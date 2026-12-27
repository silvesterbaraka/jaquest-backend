<<<<<<< HEAD
const express = require("express");
const router = express.Router();

const Appointment = require("../models/appointmentModel");

router.post("/appointments", async (req, res) => {

  try {

    const appointment = new Appointment(req.body);

    await appointment.save();

    res.status(200).json({
      success: true,
      message: "Appointment booked successfully"
    });

  } catch (error) {

    console.error(error);

    res.status(500).json({
      success: false,
      message: "Server error"
    });

  }

});

module.exports = router;
=======

const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },

  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true
  },

  purpose: {
    type: String,
    required: true
  },

  countryCode: String,

  phone: {
    type: String,
    required: true
  },

  date: {
    type: String,
    required: true
  },

  time: {
    type: String,
    required: true
  },

  message: String,
  timezone: String,

  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("Appointment", appointmentSchema);
>>>>>>> master
