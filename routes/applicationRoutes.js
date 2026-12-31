
const express = require("express");
const router = express.Router();
const multer = require("multer");
const mysqlPool = require("../config/database");

// Configure file upload handling
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB maximum per file
  }
});

// Submit scholarship application
router.post(
  "/apply",
  upload.fields([
    { name: "passport", maxCount: 1 },
    { name: "transcripts", maxCount: 1 },
    { name: "other_documents", maxCount: 1 }
  ]),
  async (req, res) => {
    try {
      console.log("Application form data:", req.body);
      console.log("Uploaded files:", req.files);

      const {
        student_name,
        email,
        dob,
        country,
        phone,
        alt_phone,
        parent_name,
        parent_contact,
        referred_by,
        message
      } = req.body;

      // Validate required fields
      if (!student_name || !email) {
        return res.status(400).json({
          success: false,
          message: "Student name and email are required"
        });
      }

      // Insert application into MySQL
      const sql = `
        INSERT INTO applications (
          student_name,
          email,
          dob,
          country,
          phone,
          alt_phone,
          parent_name,
          parent_contact,
          referred_by,
          message
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const values = [
        student_name,
        email,
        dob || null,
        country || null,
        phone || null,
        alt_phone || null,
        parent_name || null,
        parent_contact || null,
        referred_by || null,
        message || null
      ];

      const [result] = await mysqlPool.execute(sql, values);

      console.log("Application saved successfully. ID:", result.insertId);

      return res.status(201).json({
        success: true,
        message: "Application submitted successfully",
        applicationId: result.insertId
      });

    } catch (error) {
      console.error("Application submission error:", error);

      return res.status(500).json({
        success: false,
        message: "Server error while submitting application"
      });
    }
  }
);

module.exports = router;
