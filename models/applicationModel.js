<<<<<<< HEAD
=======

>>>>>>> master
const mongoose = require("mongoose");

const applicationSchema = new mongoose.Schema({
  student_name: {
    type: String,
<<<<<<< HEAD
    required: true
=======
    required: true,
    trim: true
>>>>>>> master
  },

  email: {
    type: String,
<<<<<<< HEAD
    required: true
  },

  dob: {
    type: String
  },

  country: {
    type: String
  },

  phone: {
    type: String
  },

  alt_phone: {
    type: String
  },

  parent_name: {
    type: String
  },

  parent_contact: {
    type: String
  },

  referred_by: {
    type: String
  },

  message: {
    type: String
  },
=======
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
>>>>>>> master

  createdAt: {
    type: Date,
    default: Date.now
  }
});

<<<<<<< HEAD
module.exports = mongoose.model("Application", applicationSchema);
=======
module.exports = mongoose.model("Application", applicationSchema);
>>>>>>> master
