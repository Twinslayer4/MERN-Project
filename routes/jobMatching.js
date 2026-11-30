
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const jobMatching = require('../controllers/jobMatchingController');
const validateObjectId = require('../middleware/validateObjectId');
const router = express.Router();

router.use(requireAuth);
router.param('id', validateObjectId)
router.get('/search', jobMatching.searchMyAlerts);
router.get('/', jobMatching.getMatchedJobs);
router.delete('/:id', jobMatching.deleteMatchedJob);

module.exports = router;
