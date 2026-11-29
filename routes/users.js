const express = require('express');
const resumes = require('../controllers/resumesController');
const uploadResume = require('../middleware/uploadResume');
const users = require('../controllers/usersController');
const apps = require('../controllers/applicationsController');  
const validateObjectId = require('../middleware/validateObjectId');
const { requireAuth, requireSelf } = require('../middleware/auth');
const { requireSelfOrAdmin } = require('../middleware/requireSelfOrAdmin');
const interviews = require('../controllers/interviewsController');

const router = express.Router();

// Runs before any route below that contains :userId
router.param('userId', validateObjectId);

// POST /api/users - Register a new user (open to everyone)
router.post('/', users.createUser);

// Everything below needs a logged-in user, and only their own account
// GET /api/users/:userId - Fetch one user
router.get('/:userId', requireAuth, requireSelf, users.getUser);

// GET  lists user's applications (the owner or an admin); POST creates one (owner only)
router
  .route('/:userId/applications')
  .get(requireAuth, requireSelfOrAdmin, apps.listApplications)
  .post(requireAuth, requireSelf, apps.createApplication);

router
  .route('/:userId/resumes')
  .get(requireAuth, requireSelf, resumes.listResumes)
  .post(requireAuth, requireSelf, uploadResume, resumes.createResume);

// GET lists the user's interviews; POST schedules one (owner only for both)
router
  .route('/:userId/interviews')
  .get(requireAuth, requireSelf, interviews.listInterviews)
  .post(requireAuth, requireSelf, interviews.createInterview);

module.exports = router;
