
const mongoose = require('mongoose');

const notListed = (value) => {
    if (value === null || value === undefined || value === '') {
        return 'Not listed';
    }

    return value;
};

const matchedJobSchema = new mongoose.Schema(
    {
        userID: {
            type: String,
            required: true,
            index: true
        },

        jobID: {
            type: String,
            required: true
        },

        title: {
            type: String,
            default: 'Not listed',
            set: notListed
        },

        company: {
            type: String,
            default: 'Not listed',
            set: notListed
        },

        location: {
            type: String,
            default: 'Not listed',
            set: notListed
        },

        salaryRange: {
            type: String,
            default: 'Not listed',
            set: notListed
        },

        workArrangement: {
            type: String,
            default: 'Not listed',
            set: notListed
        },

        matchedAlerts: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'JobAlert'
        }],

        experienceLevel: {
            type: String,
            default: 'Not listed',
            set: notListed
        },

        category: {
            type: String,
            default: 'Not listed',
            set: notListed
        },

        industry: {
            type: String,
            default: 'Not listed',
            set: notListed
        },

        sourceUrl: {
            type: String,
            default: 'Not listed',
            set: notListed
        },

        companyLogoUrl: {
            type: String,
            default: 'Not listed',
            set: notListed
        },

        enrichedAt: {
            type: Number,
            default: null
        }
    },
    {
        timestamps: true,
        collection: 'matchedJobs'
    }
);

// Prevent duplicate jobs for the same user
matchedJobSchema.index(
    { userID: 1, jobID: 1 },
    { unique: true }
);

module.exports = mongoose.model('MatchedJob', matchedJobSchema);
