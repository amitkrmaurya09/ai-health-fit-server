const oAuth2Client = require("../config/googleClient");
const { SCOPES } = require("../utils/constants");
const googleService = require("../services/googleService");

// Global variable to match your original code structure
let userProfileData;

exports.googleAuth = (req, res) => {
  console.log("hittttt!!!!");
  const authUrl = oAuth2Client.generateAuthUrl({
    access_type: "offline",
    scope: SCOPES,
  });
  res.redirect(authUrl);
};

exports.googleAuthCallback = async (req, res) => {
  const { code } = req.query;

  try {
    const { tokens } = await oAuth2Client.getToken(code);
    oAuth2Client.setCredentials(tokens);
    req.session.tokens = tokens;

    const profile = await googleService.getUserProfile(oAuth2Client);

    req.session.userProfile = profile;
    userProfileData = profile; // Storing in module-level var as per original code

    res.redirect("http://localhost:3000/dashboard");
  } catch (error) {
    console.error("Error retrieving access token:", error);
    res.redirect("/error");
  }
};

// Logout route for Google Fit
exports.googleLogout = async (req, res) => {
  try {
    if (oAuth2Client.credentials?.access_token) {
      await oAuth2Client.revokeCredentials();
    }
  } catch (error) {
    console.warn('Could not revoke Google token:', error.message);
  }

  userProfileData = null;

  req.session.destroy((err) => {
    if (err) {
      console.warn('Session destroy failed during logout:', err.message);
    }
    res.json({ success: true, message: 'Logged out from Google Fit' });
  });
};

// Getter to access userProfileData in other controllers
exports.getUserProfileData = () => userProfileData;