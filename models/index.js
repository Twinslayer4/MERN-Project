const User = require('./User');
const Company = require('./company');
const Application = require('./applicationStatus')
const Resume = require('./resume');
const Recommendation = require('./recommendation');
const Interview = require('./interview');
const JobAlert = require('./jobAlert');
const Notification  = require('./notifications');
const MatchedJob = require('./jobMatch');

module.exports = {
    User,
    Company,
    Application,
    Resume,
    Recommendation,
    Interview,
    JobAlert,
    Notification,
    MatchedJob
};


