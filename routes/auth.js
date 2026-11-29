const express = require('express');
const auth = require('../controllers/authController');
const emailAuth = require('../controllers/emailAuthController');

const router = express.Router();

// POST /api/auth/login - Verify credentials
// Logging in is an action rather than a resource, so this is the one
// deliberate, conventional exception to noun-only REST URLs.
router.post('/login', auth.login);

// Email verification and password recovery (all open to logged-out users)
router.post('/verify-email', emailAuth.verifyEmail);
router.post('/resend-verification', emailAuth.resendVerification);
router.post('/forgot-password', emailAuth.forgotPassword);
router.post('/reset-password', emailAuth.resetPassword);

module.exports = router;
