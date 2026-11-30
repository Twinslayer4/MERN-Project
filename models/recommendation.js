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
  applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application' },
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

recommendationSchema.index({ userID: 1, resumeId: 1, applicationId: 1 }, {
  unique: true, partialFilterExpression: { applicationId: { $type: 'objectId' } }
});

module.exports = mongoose.model('Recommendation', recommendationSchema);
