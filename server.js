
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const mysqlPool = require("./config/database");

const applicationRoutes = require("./routes/applicationRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// Main API route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "JAQuest Backend API is running"
  });
});

// Database health check
app.get("/api/health", async (req, res) => {
  let mysqlStatus = "disconnected";

  try {
    await mysqlPool.query("SELECT 1");
    mysqlStatus = "connected";
  } catch (error) {
    console.error("MySQL health check failed:", error.message);
  }

  res.status(200).json({
    success: true,
    server: "running",
    mysql: mysqlStatus,
    mongodb: mongoose.connection.readyState === 1
      ? "connected"
      : "disconnected"
  });
});

// Application and appointment routes
app.use("/api", applicationRoutes);
app.use("/api", appointmentRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found"
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error("Server error:", err.message);

  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal server error"
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`JAQuest API running on port ${PORT}`);
});

// Temporary MongoDB connection during migration
if (process.env.MONGO_URI) {
  mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 15000
  })
    .then(() => {
      console.log("MongoDB connected successfully");
    })
    .catch((error) => {
      console.error("MongoDB connection failed:", error.message);
    });
}
