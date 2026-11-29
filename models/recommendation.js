const mongoose = require('mongoose');

const recommendationSchema = new mongoose.Schema({
  userID: {
    type: String,
    required: true,
    index: true
  },
  resumeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Resume',
    required: true
  },
  recommendations: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, {
  collection: 'recommendations',
  versionKey: false
});

module.exports = mongoose.model('Recommendation', recommendationSchema);