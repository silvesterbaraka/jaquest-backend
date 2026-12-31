
const express = require("express");
const router = express.Router();
const mysqlPool = require("../config/database");

// Submit appointment booking
router.post("/appointments", async (req, res) => {
  try {
    console.log("Appointment form data:", req.body);

    const {
      name,
      email,
      purpose,
      country_code,
      country,
      phone,
      appointment_date,
      appointment_time,
      message,
      timezone
    } = req.body;

    // Validate required fields
    if (
      !name ||
      !email ||
      !purpose ||
      !phone ||
      !appointment_date ||
      !appointment_time
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required appointment details"
      });
    }

    // Insert appointment into MySQL
    const sql = `
      INSERT INTO appointments (
        name,
        email,
        purpose,
        country_code,
        country,
        phone,
        appointment_date,
        appointment_time,
        message,
        timezone
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
      name,
      email,
      purpose,
      country_code || null,
      country || null,
      phone,
      appointment_date,
      appointment_time,
      message || null,
      timezone || null
    ];

    const [result] = await mysqlPool.execute(sql, values);

    console.log("Appointment saved successfully. ID:", result.insertId);

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully",
      appointmentId: result.insertId
    });

  } catch (error) {
    console.error("Appointment submission error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to book appointment"
    });
  }
});

module.exports = router;
