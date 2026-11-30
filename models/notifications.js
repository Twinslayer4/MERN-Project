const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userID: {
      type: String,
      required: true,
      index: true
    },
    type: {
      type: String,
      enum: ['interview', 'job', 'follow-up'],
      required: true
    },
    title: {
      type: String,
      required: true
    },
    description: {
      type: String,
      required: true
    },
    read: {
      type: Boolean,
      default: false
    },
    relatedJobAlert: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'JobAlert',
      default: null
    }
  },
  {
    timestamps: true,
    collection: 'notifications'
  }
);

module.exports = mongoose.model('Notification', notificationSchema);