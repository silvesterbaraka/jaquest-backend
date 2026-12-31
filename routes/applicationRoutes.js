const express = require("express");
const router = express.Router();
const multer = require("multer");
const db = require("../config/database");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

router.post(
  "/apply",
  upload.fields([
    { name: "passport", maxCount: 1 },
    { name: "transcripts", maxCount: 1 },
    { name: "other_documents", maxCount: 1 }
  ]),
  async (req, res) => {
    try {
      const {
        student_name, email, dob, country, phone, alt_phone,
        parent_name, parent_contact, referred_by, message
      } = req.body;

      if (!student_name || !email) {
        return res.status(400).json({
          success: false,
          message: "Student name and email are required"
        });
      }

      const sql = `
        INSERT INTO applications
        (student_name, email, dob, country, phone, alt_phone,
         parent_name, parent_contact, referred_by, message)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      await db.execute(sql, [
        student_name.trim(),
        email.trim().toLowerCase(),
        dob || null,
        country || null,
        phone || null,
        alt_phone || null,
        parent_name || null,
        parent_contact || null,
        referred_by || null,
        message || null
      ]);

      res.status(201).json({
        success: true,
        message: "Application submitted successfully"
      });
    } catch (error) {
      console.error("Application submission error:", error.message);
      res.status(500).json({
        success: false,
        message: "Server error while submitting application"
      });
    }
  }
);

module.exports = router;
