const express = require('express');
const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const recommendations = require('../controllers/recommendationsController')


router.use(requireAuth)
router.post('/analyze', recommendations.analyzeResume);
router.get('/:resumeId', recommendations.getRecommendations);
module.exports = router;