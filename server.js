require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");

const mysqlPool = require("./config/database");
const applicationRoutes = require("./routes/applicationRoutes");
const adminDocumentRoutes = require("./routes/adminDocumentRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");

const app = express();
app.set("trust proxy", 1);
if (!process.env.ADMIN_JWT_SECRET || process.env.ADMIN_JWT_SECRET.length < 32) {
  throw new Error("ADMIN_JWT_SECRET must be configured with at least 32 characters.");
}
app.disable("x-powered-by");

const allowedOrigins = (process.env.FRONTEND_ORIGINS || "")
  .split(",")
  .map(value => value.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    // The public application form sends cross-origin requests from GitHub Pages.
    if (!origin) {
      return callback(null, true);
    }
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    if (process.env.NODE_ENV !== "production" && allowedOrigins.length === 0) {
      return callback(null, true);
    }
    return callback(new Error("Origin not allowed by CORS."));
  },
  credentials: true,
  methods: ["GET", "POST", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type"]
}));

app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(cookieParser());

// Serve the administrator portal from the same origin as its API.
// This keeps the HttpOnly session cookie same-origin.
app.use("/admin", express.static(path.join(__dirname, "public", "admin")));

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "JAQuest Backend API is running"
  });
});

app.get("/api/health", async (req, res) => {
  try {
    await mysqlPool.query("SELECT 1");
    res.status(200).json({
      success: true,
      server: "running",
      mysql: "connected"
    });
  } catch (error) {
    console.error("MySQL health check failed:", error.message);
    res.status(503).json({
      success: false,
      server: "running",
      mysql: "disconnected"
    });
  }
});

app.use("/api", applicationRoutes);
app.use("/api/admin", adminDocumentRoutes);
app.use("/api", appointmentRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found"
  });
});

app.use((err, req, res, next) => {
  console.error("Server error:", err.message);

  if (err.message === "Origin not allowed by CORS.") {
    return res.status(403).json({
      success: false,
      message: "Request origin is not permitted."
    });
  }

  if (err instanceof require("multer").MulterError) {
    return res.status(400).json({
      success: false,
      message: err.code === "LIMIT_FILE_SIZE"
        ? "Each document must be smaller than 1 MB."
        : "The uploaded documents could not be accepted."
    });
  }

  res.status(err.status || 500).json({
    success: false,
    message: err.status === 400
      ? err.message
      : "Internal server error"
  });
});

const PORT = Number(process.env.PORT || 5000);

async function start() {
  try {
    await mysqlPool.testDatabaseConnection();
    app.listen(PORT, () => {
      console.log(`JAQuest API running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Unable to start because MySQL is unavailable:", error.message);
    process.exit(1);
  }
}

start();