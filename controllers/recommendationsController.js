const fs = require('fs/promises');
const path = require('path');
const { PDFParse } = require('pdf-parse');
const { Resume } = require('../models');
const { generateRecommendations } = require('../services/geminiService');

const UPLOAD_DIR = process.env.UPLOAD_DIR ||
  path.join(__dirname, '..', 'uploads', 'resumes');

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

    // Generate AI recommendations
    const recommendations = await generateRecommendations(
      resumeText,
      jobDescription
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