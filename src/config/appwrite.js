const { Client, Databases } = require("node-appwrite");
require("dotenv").config();

const client = new Client();

client
  .setEndpoint("https://cloud.appwrite.io/v1")
  .setProject(process.env.PROJECT_ID)
  .setKey(process.env.API_KEY);

const database = new Databases(client);

module.exports = { database };