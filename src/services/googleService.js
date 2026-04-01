const { google } = require("googleapis");

exports.getUserProfile = async (auth) => {
  const service = google.people({ version: "v1", auth });
  const profile = await service.people.get({
    resourceName: "people/me",
    personFields: "names,photos,emailAddresses",
  });

  const displayName = profile.data.names[0].displayName;
  const url = profile.data.photos[0].url;
  let userID = profile.data.resourceName;
  userID = parseInt(userID.replace("people/", ""), 10);
  
  return { displayName, profilePhotoUrl: url, userID };
};

exports.fetchAndParseFitnessData = async (auth) => {
  const fitness = google.fitness({ version: "v1", auth });

  // --- FIX STARTS HERE ---
  // 1. Get the current date
  const today = new Date();
  
  // 2. Reset hours, minutes, seconds to Midnight (00:00:00)
  today.setHours(0, 0, 0, 0);

  const sevenDaysInMillis = 14 * 24 * 60 * 60 * 1000;
  
  // 3. Calculate start time relative to Midnight, not Date.now()
  const startTimeMillis = today.getTime() - sevenDaysInMillis; 
  const endTimeMillis = today.getTime() + 24 * 60 * 60 * 1000; 
  // --- FIX ENDS HERE ---

  const response = await fitness.users.dataset.aggregate({
    userId: "me",
    requestBody: {
      aggregateBy: [
        // --- ACTIVITY ---
        { dataTypeName: "com.google.step_count.delta" },
        { dataTypeName: "com.google.calories.expended" }, // NEW
        { dataTypeName: "com.google.distance.delta" }, // NEW
        { dataTypeName: "com.google.active_minutes" }, // NEW
        
        // --- VITALS ---
        { dataTypeName: "com.google.heart_rate.bpm" },
        { dataTypeName: "com.google.blood_pressure" },
        { dataTypeName: "com.google.blood_glucose" },
        { dataTypeName: "com.google.oxygen_saturation" }, // NEW
        // { dataTypeName: "com.google.body.temperature" }, // NEW

        // --- BODY ---
        { dataTypeName: "com.google.weight" },
        { dataTypeName: "com.google.height" },
        { dataTypeName: "com.google.body.fat.percentage" },
        
        // --- SLEEP & REPRO ---
        { dataTypeName: "com.google.sleep.segment" },
        { dataTypeName: "com.google.menstruation" },
        
        // --- NUTRITION ---
        { dataTypeName: "com.google.hydration" }, // NEW
      ],
      bucketByTime: { durationMillis: 86400000 }, // 24-hour buckets aligned to midnight
      startTimeMillis,
      endTimeMillis,
    },
  });

  const fitnessData = response.data.bucket;
  const formattedData = [];

  fitnessData.map((data) => {
    const date = new Date(parseInt(data.startTimeMillis));
    const formattedDate = date.toDateString();

    const formattedEntry = {
      date: formattedDate,
      step_count: 0,
      calories_burned: 0,
      distance_km: 0,
      active_minutes: 0,
      
      heart_rate: 0,
      blood_pressure: [], // [systolic, diastolic]
      glucose_level: 0,
      oxygen_saturation: 0,
      
      weight: 0,
      height_in_cms: 0,
      body_fat_in_percent: 0,
      
      sleep_hours: 0,
      menstrual_cycle_start: "",
      water_intake_liters: 0
    };


    const datasetMap = data.dataset;
    datasetMap.map((mydataset) => {
      const point = mydataset.point;
      if (point && point.length > 0) {
        const value = point[0].value;
        switch (mydataset.dataSourceId) {
          case "derived:com.google.step_count.delta:com.google.android.gms:aggregated":
            formattedEntry.step_count = value[0]?.intVal || 0;
            break;
          case "derived:com.google.blood_glucose.summary:com.google.android.gms:aggregated":
            let glucoseLevel = 0;
            if (mydataset.point[0]?.value?.length > 0) {
                mydataset.point[0].value.map((data) => {
                    if (data.fpVal) glucoseLevel = data.fpVal * 10;
                });
            }
            formattedEntry.glucose_level = glucoseLevel;
            break;
          case "derived:com.google.blood_pressure.summary:com.google.android.gms:aggregated":
            let finalData = [0, 0];
            const BParray = mydataset.point[0]?.value;
            if (BParray && BParray.length > 0) {
                BParray.map((data) => {
                    if (data.fpVal) {
                        if (data.fpVal > 100) finalData[0] = data.fpVal;
                        else if (data.fpVal < 100) finalData[1] = data.fpVal;
                    }
                });
            }
            formattedEntry.blood_pressure = finalData;
            break;
          case "derived:com.google.heart_rate.summary:com.google.android.gms:aggregated":
            let heartData = 0;
            const heartArray = mydataset.point[0]?.value;
            if (heartArray && heartArray.length > 0) {
                heartArray.map((data) => {
                    if (data.fpVal) heartData = data.fpVal;
                });
            }
            formattedEntry.heart_rate = heartData;
            break;
          case "derived:com.google.weight.summary:com.google.android.gms:aggregated":
            formattedEntry.weight = value[0]?.fpVal || 0;
            break;
          case "derived:com.google.height.summary:com.google.android.gms:aggregated":
            formattedEntry.height_in_cms = value[0]?.fpVal * 100 || 0;
            break;
          case "derived:com.google.sleep.segment:com.google.android.gms:merged":
            formattedEntry.sleep_hours = mydataset.point[0]?.value || 0;
            break;
          case "derived:com.google.body.fat.percentage.summary:com.google.android.gms:aggregated":
            let bodyFat = 0;
            if (mydataset.point[0]?.value?.length > 0) {
                bodyFat = mydataset.point[0].value[0].fpVal;
            }
            formattedEntry.body_fat_in_percent = bodyFat;
            break;
          case "derived:com.google.menstruation:com.google.android.gms:aggregated":
            formattedEntry.menstrual_cycle_start = mydataset.point[0]?.value[0]?.intVal || 0;
            break;
          default:
            break;
        }
      }
    });
    formattedData.push(formattedEntry);
  });
  
  return formattedData;
};