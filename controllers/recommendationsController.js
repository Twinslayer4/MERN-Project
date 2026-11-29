const fs = require('fs/promises');
const path = require('path');
const { PDFParse } = require('pdf-parse');
const { Resume, Recommendation } = require('../models');
const { generateRecommendations } = require('../services/geminiService');

const UPLOAD_DIR = process.env.UPLOAD_DIR ||
  path.join(__dirname, '..', 'uploads', 'resumes');

// POST /api/recommendations/analyze
exports.analyzeResume = async (req, res, next) => {
  let parser;

  try {
    const { resumeId, jobDescription } = req.body;

    // Validate request
    if (!resumeId || !jobDescription) {
      return res.status(400).json({
        error: 'resumeId and jobDescription are required'
      });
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
    await Recommendation.findOneAndUpdate(
    {
        userID: req.userId,
        resumeId: resume._id
    },
    {
        recommendations
    },
    {
        upsert: true,
        new: true,
        runValidators: true
    }
    );

    res.status(200).json({
      resumeId: resume._id,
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

    const recommendation = await Recommendation.findOne({
      userID: req.userId,
      resumeId
    });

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