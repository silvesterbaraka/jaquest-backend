require("dotenv").config();
const mongoose = require("mongoose");

async function testConnection() {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000
    });

    console.log("SUCCESS: MongoDB connected!");
    console.log("Database:", mongoose.connection.name);

  } catch (error) {
    console.log("\nCONNECTION FAILED");
    console.log("Error:", error.name);
    console.log("Message:", error.message);

    if (error.reason && error.reason.servers) {
      console.log("\nDETAILED SERVER ERRORS:");

      for (const [address, server] of error.reason.servers) {
        console.log("Server:", address);
        console.log("Error type:", server.error?.name || "Unknown");
        console.log("Details:", server.error?.message || "No additional details");
      }
    }
  } finally {
    await mongoose.disconnect();
  }
}

testConnection();
