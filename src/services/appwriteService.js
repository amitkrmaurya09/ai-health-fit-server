const { ID } = require("node-appwrite");
const { database } = require("../config/appwrite");

exports.saveUserDataToAppwrite = async (userData) => {
  try {
    const collectionId = process.env.COLLECTION_ID;
    const databaseId = process.env.DATABASE_ID;

    const users = await database.listDocuments(databaseId, collectionId);
    const userExists = users.documents.some(
      (user) => user.profileURL === userData.profilePhoto
    );
    
    if (!userExists) {
      const response = await database.createDocument(
        databaseId,
        collectionId,
        ID.unique(),
        {
          username: userData.userName,
          profileURL: userData.profilePhoto,
          userID: userData.userID,
        }
      );
      console.log("Data saved to Appwrite:", response);
    } else {
      console.log("user already exists");
    }
  } catch (error) {
    console.error("Error saving user data to Appwrite:", error);
  }
};

exports.saveFitnessDataToAppwrite = async (fitnessData) => {
  try {
    const collectionId = process.env.FITNESS_COLLECTION_ID;
    const databaseId = process.env.DATABASE_ID;

    const response = await database.createDocument(
      databaseId,
      collectionId,
      ID.unique(),
      {
        Date: new Date(fitnessData.date),
        stepCount: fitnessData.step_count.toString(),
        Height: fitnessData.height_in_cms,
        Weight: fitnessData.weight,
        menstrualCycle: fitnessData.menstrual_cycle_start.toString(),
        HeartRate: fitnessData.heart_rate,
        glucoseLevel: fitnessData.glucose_level,
        bodyFat: fitnessData.body_fat_in_percent,
        bloodPressure: fitnessData.blood_pressure.toString(),
      }
    );
    console.log("Fitness Data saved to Appwrite:", response);
  } catch (error) {
    console.error("Error saving fitness data to Appwrite:", error);
  }
};