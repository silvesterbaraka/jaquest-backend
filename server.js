
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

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
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    server: "running",
    database: mongoose.connection.readyState === 1
      ? "connected"
      : "disconnected"
  });
});

// TEMPORARY: Check backend outbound IP
app.get("/debug/outbound-ip", async (req, res) => {
  try {
    const response = await fetch(
      "https://api.ipify.org?format=json"
    );

    const data = await response.json();

    res.json({
      outbound: data.ip
    });
  } catch (error) {
    console.error("Outbound IP check failed:", error.message);

    res.status(500).json({
      error: "Unable to determine outbound IP"
    });
  }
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

// Start server
app.listen(PORT, () => {
  console.log(`JAQuest API running on port ${PORT}`);
});

// MongoDB connection
if (!process.env.MONGO_URI) {
  console.error("MONGO_URI environment variable is missing");
} else {
  mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 15000
  })
    .then(() => {
      console.log("MongoDB connected successfully");
    })
    .catch((error) => {
      console.error(
        "MongoDB connection failed:",
        error.message
      );
    });
}
