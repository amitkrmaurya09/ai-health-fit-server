const express = require("express");
const session = require("express-session");
const crypto = require("crypto");
const cors = require("cors");
const path = require("path");
const apiRoutes = require("./src/routes/apiRoutes");
require("dotenv").config();

const app = express();
const secretKey = crypto.randomBytes(32).toString("hex");

// UPDATE THIS SECTION
app.use(
    cors({
      origin: "http://localhost:3000", // Ensure this matches your React URL exactly
      credentials: true,               // <--- THIS IS THE MISSING LINE
    })
  );

app.use(
  session({
    secret: secretKey,
    resave: false,
    saveUninitialized: true,
  })
);

// Use the modular routes
app.use("/", apiRoutes);

app.listen(8000, () => {
  console.log("service listening at 8000");
});