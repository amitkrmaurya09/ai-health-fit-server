const { google } = require("googleapis");

const DAY_MS = 24 * 60 * 60 * 1000;
const MS_PER_HOUR = 60 * 60 * 1000;
const LOOKBACK_DAYS = 14;
const MMOL_L_TO_MG_DL = 18.0182;

const getValueNumber = (value = {}) => {
  const raw = value.fpVal ?? value.intVal;
  const number = Number(raw);
  return Number.isFinite(number) ? number : 0;
};

const getPointValues = (point = {}) => (point.value || []).map(getValueNumber);

const getPointTotal = (points = []) =>
  points.reduce((sum, point) => sum + getValueNumber(point.value?.[0]), 0);

const getSummaryAverage = (point = {}) => getPointValues(point)[0] || 0;

const roundTo = (value, decimals = 0) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  const factor = 10 ** decimals;
  return Math.round(number * factor) / factor;
};

const timeToMillis = (time) => {
  const value = Number(time || 0);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return String(Math.trunc(value)).length > 13 ? value / 1e6 : value;
};

const getDurationHours = (point = {}) => {
  const start = timeToMillis(point.startTimeNanos || point.startTimeMillis);
  const end = timeToMillis(point.endTimeNanos || point.endTimeMillis);
  const diff = end - start;
  return diff > 0 ? diff / MS_PER_HOUR : 0;
};

const getDataType = (dataset = {}) =>
  dataset.dataTypeName || dataset.dataSourceId || "";

const createEmptyEntry = (date) => ({
  date,
  step_count: 0,
  calories_burned: 0,
  distance_km: 0,
  active_minutes: 0,

  heart_rate: 0,
  blood_pressure: [],
  glucose_level: 0,
  oxygen_saturation: 0,

  weight: 0,
  height_in_cms: 0,
  body_fat_in_percent: 0,

  sleep_hours: 0,
  menstrual_cycle_start: "",
  water_intake_liters: 0,
});

const finalizeEntry = (entry) => ({
  ...entry,
  step_count: Math.round(entry.step_count),
  calories_burned: Math.round(entry.calories_burned),
  distance_km: roundTo(entry.distance_km, 2),
  active_minutes: Math.round(entry.active_minutes),
  heart_rate: Math.round(entry.heart_rate),
  blood_pressure: entry.blood_pressure.map((value) => Math.round(value)),
  glucose_level: Math.round(entry.glucose_level),
  oxygen_saturation: roundTo(entry.oxygen_saturation, 1),
  weight: roundTo(entry.weight, 1),
  height_in_cms: Math.round(entry.height_in_cms),
  body_fat_in_percent: roundTo(entry.body_fat_in_percent, 1),
  sleep_hours: roundTo(entry.sleep_hours, 1),
  water_intake_liters: roundTo(entry.water_intake_liters, 2),
});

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

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const startTimeMillis = today.getTime() - LOOKBACK_DAYS * DAY_MS;
  const endTimeMillis = today.getTime() + DAY_MS;

  const response = await fitness.users.dataset.aggregate({
    userId: "me",
    requestBody: {
      aggregateBy: [
        { dataTypeName: "com.google.step_count.delta" },
        { dataTypeName: "com.google.calories.expended" },
        { dataTypeName: "com.google.distance.delta" },
        { dataTypeName: "com.google.active_minutes" },
        { dataTypeName: "com.google.heart_rate.bpm" },
        { dataTypeName: "com.google.blood_pressure" },
        { dataTypeName: "com.google.blood_glucose" },
        { dataTypeName: "com.google.oxygen_saturation" },
        { dataTypeName: "com.google.weight" },
        { dataTypeName: "com.google.height" },
        { dataTypeName: "com.google.body.fat.percentage" },
        { dataTypeName: "com.google.sleep.segment" },
        { dataTypeName: "com.google.menstruation" },
        { dataTypeName: "com.google.hydration" },
      ],
      bucketByTime: { durationMillis: DAY_MS },
      startTimeMillis,
      endTimeMillis,
    },
  });

  return (response.data.bucket || []).map((bucket) => {
    const date = new Date(Number(bucket.startTimeMillis)).toDateString();
    const entry = createEmptyEntry(date);

    (bucket.dataset || []).forEach((dataset) => {
      const points = dataset.point || [];

      if (points.length === 0) return;

      const firstPoint = points[0];
      const values = getPointValues(firstPoint);
      const typeName = getDataType(dataset);

      if (typeName.includes("step_count")) {
        entry.step_count += getPointTotal(points);
      } else if (typeName.includes("calories.expended")) {
        entry.calories_burned += getPointTotal(points);
      } else if (typeName.includes("distance.delta")) {
        entry.distance_km += getPointTotal(points) / 1000;
      } else if (typeName.includes("active_minutes")) {
        entry.active_minutes += getPointTotal(points);
      } else if (typeName.includes("heart_rate")) {
        entry.heart_rate = getSummaryAverage(firstPoint);
      } else if (typeName.includes("oxygen_saturation")) {
        const average = getSummaryAverage(firstPoint);
        entry.oxygen_saturation = average > 1 ? average : average * 100;
      } else if (typeName.includes("blood_pressure")) {
        const averageSystolic = values[0] || 0;
        const averageDiastolic = values[3] || 0;
        entry.blood_pressure =
          averageSystolic && averageDiastolic ? [averageSystolic, averageDiastolic] : [];
      } else if (typeName.includes("blood_glucose")) {
        entry.glucose_level = getSummaryAverage(firstPoint) * MMOL_L_TO_MG_DL;
      } else if (typeName.includes("weight")) {
        entry.weight = getSummaryAverage(firstPoint);
      } else if (typeName.includes("height")) {
        entry.height_in_cms = getSummaryAverage(firstPoint) * 100;
      } else if (typeName.includes("sleep.segment")) {
        entry.sleep_hours += points.reduce((sum, point) => sum + getDurationHours(point), 0);
      } else if (typeName.includes("body.fat.percentage")) {
        entry.body_fat_in_percent = getSummaryAverage(firstPoint);
      } else if (typeName.includes("menstruation")) {
        entry.menstrual_cycle_start = values[0] || "";
      } else if (typeName.includes("hydration")) {
        entry.water_intake_liters += getPointTotal(points);
      }
    });

    return finalizeEntry(entry);
  });
};
