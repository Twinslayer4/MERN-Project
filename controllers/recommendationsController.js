const fs = require('fs/promises');
const path = require('path');
const { isObjectIdOrHexString } = require('mongoose');
const { PDFParse } = require('pdf-parse');
const { Application, Resume, Recommendation } = require('../models');
const { generateRecommendations } = require('../services/geminiService');

const UPLOAD_DIR = process.env.UPLOAD_DIR ||
  path.join(__dirname, '..', 'uploads', 'resumes');

function recommendationFilter(userID, resumeId, applicationId) {
  return { userID, resumeId, applicationId: applicationId ?? { $exists: false } };
}

// POST /api/recommendations/analyze
exports.analyzeResume = async (req, res, next) => {
  let parser;

  try {
    const { resumeId, applicationId, jobDescription: description } = req.body || {};
    if (!isObjectIdOrHexString(resumeId) || (applicationId !== undefined && !isObjectIdOrHexString(applicationId))) {
      return res.status(400).json({ error: 'Enter valid resume and application IDs' });
    }

    // Find resume in database
    const resume = await Resume.findById(resumeId);

    if (!resume) {
      return res.status(404).json({
        error: 'Resume not found'
      });
    }

    // Verify ownership
    if (String(resume.userID) !== req.userId) {
      return res.status(403).json({
        error: 'You do not have permission to access this resume'
      });
    }

    let jobDescription = description;
    if (applicationId) {
      const application = await Application.findOne({ _id: applicationId, userID: req.userId }).lean();
      if (!application) return res.status(404).json({ error: 'Application not found' });
      jobDescription = application.jobDescription;
    }
    if (typeof jobDescription !== 'string' || !jobDescription.trim() || jobDescription.length > 10000) {
      return res.status(400).json({ error: 'Provide a job description of up to 10000 characters' });
    }
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: 'The recommendation service is not configured' });
    }

    // Read stored PDF
    const filePath = path.join(UPLOAD_DIR, resume.storedName);
    const pdfBuffer = await fs.readFile(filePath);

    // Extract PDF text
    parser = new PDFParse({
      data: new Uint8Array(pdfBuffer)
    });

    const result = await parser.getText();
    const resumeText = result.text.trim();

    if (!resumeText) {
      return res.status(422).json({
        error: 'Could not extract readable text from this PDF'
      });
    }

    // Generate Gemini Ai recommendations
    const recommendations = await generateRecommendations(
      resumeText,
      jobDescription
    );

    //Saves Recommendations to database 
    await Recommendation.updateOne(recommendationFilter(req.userId, resume._id, applicationId),
      { $set: { recommendations } }, { upsert: true, runValidators: true });

    res.status(200).json({
      resumeId: resume._id,
      applicationId,
      recommendations
    });

  } catch (err) 
  {
    console.error('Resume recommendation error:', err);

  if ([429, 500, 502, 503, 504].includes(Number(err.status))) {
    return res.status(503).json({
      error: 'The AI recommendation service is temporarily unavailable. Please try again later.'
    });
  }

  next(err);
  } finally {
    if (parser) {
      await parser.destroy().catch(() => {});
    }
  }
};

// GET /api/recommendations/:resumeId
exports.getRecommendations = async (req, res, next) => {
  try {
    const { resumeId } = req.params;
    const { applicationId } = req.query;
    if (!isObjectIdOrHexString(resumeId) || (applicationId !== undefined && !isObjectIdOrHexString(applicationId))) {
      return res.status(400).json({ error: 'Enter valid resume and application IDs' });
    }
    if (!await Resume.exists({ _id: resumeId, userID: req.userId })) {
      return res.status(404).json({ error: 'Resume not found' });
    }
    if (applicationId && !await Application.exists({ _id: applicationId, userID: req.userId })) {
      return res.status(404).json({ error: 'Application not found' });
    }

    const recommendation = await Recommendation.findOne(recommendationFilter(req.userId, resumeId, applicationId));

    if (!recommendation) {
      return res.status(404).json({
        error: 'No recommendations found for this resume'
      });
    }

    res.status(200).json(recommendation);
  } catch (err) {
    next(err);
  }
};
