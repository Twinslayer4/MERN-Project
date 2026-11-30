const { GoogleGenAI } = require('@google/genai');

const MODEL = 'gemini-3.1-flash-lite';

exports.generateRecommendations = async (resumeText, jobDescription) => 
{
  if (!process.env.GEMINI_API_KEY) {
    const error = new Error('The recommendation service is not configured.');
    error.status = 503;
    throw error;
  }
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const prompt = `
	You are a career advisor helping users build portfolio projects. Whetever they are a software enginner to being a
pre health student looking for ways to get experience for medical school applications

Analyze the Resume against Job Descriptions

RESUME
${resumeText}

JOB DESCRIPTION
${jobDescription}

Return ONLY valid JSON with this structure:
{
  "summary": "Brief explanation of how well the candidate matches the job",
  "matchedSkills": ["skills the candidate already demonstrates"],
  "missingSkills": ["important skills the candidate should develop"],
  "projects": [
    {
      "title": "Project title",
      "description": "What the project does and why it is useful",
      "skillsToPractice": ["skills developed by this project"],
      "techStack": ["recommended technologies"],
      "features": ["important project features"],
      "difficulty": "Beginner, Intermediate, or Advanced"
    }
  ]
}

Provide exactly 3 distinct, realistic portfolio projects/experiences
Prioritize projects that help address the candidate's missing skills.
Do not claim the candidate has skills that are not supported by the resume.

`;

  let response;

  for (let attempt = 1; attempt <= 3; attempt++) {
    console.log(`Starting Gemini attempt ${attempt}/3...`);
    try {
      response = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.4
        }
      });
      console.log('Gemini response received.');
      break;
    } catch (error) {
      const status = Number(error.status || error.code);
      const retryable = [429, 500, 502, 503, 504].includes(status);

      if (!retryable || attempt === 3) {
        throw error;
      }

      console.log(`Gemini temporarily unavailable. Retry ${attempt}/3...`);

      await new Promise(resolve =>
        setTimeout(resolve, attempt * 3000)
      );
    }
  }

  const text = response.text;

  if (!text) {
    throw new Error('Gemini returned an empty response');
  }

  const recommendations = JSON.parse(text);
  const isStringList = value => Array.isArray(value) && value.every(item => typeof item === 'string');

  if (
    typeof recommendations?.summary !== 'string' ||
    !isStringList(recommendations.matchedSkills) ||
    !isStringList(recommendations.missingSkills) ||
    !Array.isArray(recommendations.projects) ||
    recommendations.projects.length !== 3 ||
    !recommendations.projects.every(project => project && typeof project.title === 'string' &&
      typeof project.description === 'string' && typeof project.difficulty === 'string' && isStringList(project.features))
  ) {
    throw new Error('Gemini returned an invalid recommendation format');
  }

  return recommendations;


};
