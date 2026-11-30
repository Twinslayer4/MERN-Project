const mongoose = require('mongoose')

const jobAlertSchema = new mongoose.Schema(
    {
        userID: {
            type: String,
            required: [true, 'userID required'],
            trim: true,
            index: true
        },

        role: {
            type: String,
            required: [true, 'role required']
        },
        location: {
            type: String,
            required: [true, 'role required']
        },
        frequency: {
            type: String,
            enum: ['instant', 'daily', 'weekly'],
            default: 'instant',
            required: true
        },
        active: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true,
        collection: 'jobAlerts'
    }
);

module.exports = mongoose.model('JobAlert', jobAlertSchema);