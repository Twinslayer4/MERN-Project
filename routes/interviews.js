const express = require('express');
const validateObjectId = require('../middleware/validateObjectId');
const { requireAuth } = require('../middleware/auth');
const interviews = require('../controllers/interviewsController');

const router = express.Router();

// Rejects malformed ids with a 400 before any handler runs
router.param('id', validateObjectId);

// Every route in this file requires a logged-in user
router.use(requireAuth);

// GET / PATCH / DELETE /api/interviews/:id
router
  .route('/:id')
  .get(interviews.getInterview)
  .patch(interviews.updateInterview)
  .delete(interviews.deleteInterview);

module.exports = router;