const mongoose = require('mongoose');

// The types offered by the calendar page's dropdown.
// Kept here so the controller reads them from one place.
const INTERVIEW_TYPES = [
  'Technical interview',
  'Behavioral interview',
  'On-site interview',
  'Final interview',
  'Recruiter screen'
];

const interviewSchema = new mongoose.Schema(
  {
    userID: {
      type: String,
      required: [true, 'userID Required'],
      trim: true,
      index: true
    },

    company: {
      type: String,
      required: [true, 'company Required'],
      trim: true
    },

    role: {
      type: String,
      required: [true, 'role Required'],
      trim: true
    },

    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application' },
    notes: { type: String, default: '', trim: true, maxlength: 2000 },

    type: {
      type: String,
      enum: INTERVIEW_TYPES,
      default: INTERVIEW_TYPES[0]
    },

    // Kept as plain strings, exactly as the calendar page's date and time
    // inputs produce them. This avoids time zone shifts moving an interview
    // to a different day.
    date: {
      type: String,
      required: [true, 'date Required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD']
    },

    time: {
      type: String,
      required: [true, 'time Required'],
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'time must be HH:MM (24-hour)']
    }
  },
  {
    collection: 'interview',
    versionKey: false
  }
);

module.exports = mongoose.model('Interview', interviewSchema);
