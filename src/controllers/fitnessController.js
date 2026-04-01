const oAuth2Client = require("../config/googleClient");
const googleService = require("../services/googleService");
const authController = require("./authController");

// We no longer need appwriteService since we aren't saving data
// const appwriteService = require("../services/appwriteService");

exports.fetchData = async (req, res) => {
  try {
    // 1. Get user data from memory
    const userProfileData = authController.getUserProfileData();

    // 2. SAFETY CHECK: If server restarted, this might be null.
    if (!userProfileData) {
        console.log("⚠️ Session missing. Requesting re-login.");
        return res.status(401).json({ error: "Session expired. Please reconnect Google Fit." });
    }
    
    const userName = userProfileData.displayName;
    const profilePhoto = userProfileData.profilePhotoUrl;
    const userId = userProfileData.userID;

    // 3. Fetch Data from Google (Read Only)
    console.log("Fetching data from Google...");
    const formattedData = await googleService.fetchAndParseFitnessData(oAuth2Client);
    console.log("data",formattedData);

    console.log("✅ Fitness data fetched successfully! (Skipping Database Save)");
    
    // 4. Send data directly to Frontend
    res.send({
      userName,
      profilePhoto,
      userId,
      formattedData,
    });

  } catch (error) {
    console.error("❌ Error fetching fitness data:", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};