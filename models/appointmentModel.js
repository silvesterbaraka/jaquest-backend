<<<<<<< HEAD
const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema({

  name: {
    type: String,
    required: true
=======

const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
>>>>>>> master
  },

  email: {
    type: String,
<<<<<<< HEAD
    required: true
=======
    required: true,
    lowercase: true,
    trim: true
>>>>>>> master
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
<<<<<<< HEAD

=======
>>>>>>> master
  timezone: String,

  createdAt: {
    type: Date,
    default: Date.now
  }
<<<<<<< HEAD

});

module.exports = mongoose.model("Appointment", appointmentSchema);
=======
});

module.exports = mongoose.model("Appointment", appointmentSchema);
>>>>>>> master
