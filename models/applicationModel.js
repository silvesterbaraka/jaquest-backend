
const mongoose = require("mongoose");

const applicationSchema = new mongoose.Schema({
  student_name: {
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

  dob: String,
  country: String,
  phone: String,
  alt_phone: String,
  parent_name: String,
  parent_contact: String,
  referred_by: String,
  message: String,

  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("Application", applicationSchema);
