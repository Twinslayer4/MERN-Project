const express = require('express');
const validateObjectId = require('../middleware/validateObjectId');
const { requireAuth } = require('../middleware/auth');
const alerts = require('../controllers/jobAlertController');
const router = express.Router();


// Validate database's IDs
router.param('id', validateObjectId);

// Every Alerts route requires authentication
router.use(requireAuth);

// Notifications Feed
router.get('/', alerts.getNotifications);
router.patch('/:id/read', alerts.markNotificationRead);


// Job alert preferences
router
  .route('/jobs')
  .get(alerts.getJobAlerts)
  .post(alerts.createJobAlert);

router.delete('/jobs/:id', alerts.deleteJobAlert);

module.exports = router;