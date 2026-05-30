const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const fitnessController = require("../controllers/fitnessController");

router.get("/auth/google", authController.googleAuth);
router.get("/auth/google/callback", authController.googleAuthCallback);
router.get("/auth/logout", authController.googleLogout);
router.get("/fetch-data", fitnessController.fetchData);

module.exports = router;