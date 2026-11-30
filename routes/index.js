const express = require('express');

const router = express.Router();

// GET /api/ping - Health check
router.get('/ping', (req, res) => {
  res.status(200).json({ message: 'Hello World' });
});

router.use('/auth', require('./auth'));
router.use('/lookup', require('./lookup'));
router.use('/users', require('./users'));
router.use('/applications', require('./applications'));
router.use('/admin', require('./admin'));
router.use('/resumes', require('./resumes'));
router.use('/recommendations', require('./recommendations'));
router.use('/interviews', require('./interviews'));
router.use('/alerts', require('./alerts'));
router.use('/job-matching', require('./jobMatching'));

module.exports = router;
