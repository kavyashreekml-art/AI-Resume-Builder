
const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

async function evaluateResume(resumeText) {
  const prompt = `
You are a professional resume evaluator.

Analyze the following student resume carefully.

Give a fair rating out of 100.

Evaluate:
1. Technical Skills
2. Education
3. Projects
4. Work Experience
5. Resume Presentation

Return the result in valid JSON only.

Use this structure:

{
  "overallRating": 0,
  "grade": "",
  "technicalSkillsRating": 0,
  "educationRating": 0,
  "projectsRating": 0,
  "experienceRating": 0,
  "presentationRating": 0,
  "candidateOverview": "",
  "technicalSkills": [],
  "strengths": [],
  "weaknesses": [],
  "missingSkills": [],
  "improvementSuggestions": [],
  "detailedExplanation": ""
}

Rules:
- Give realistic marks.
- Do not invent candidate information.
- Do not penalize freshers for having no work experience.
- Explain every important weakness.
- Give practical improvement suggestions.
- Treat missing information as unknown, not as proof of lack of ability.

RESUME:
${resumeText}
`;

  const result = await ai.models.generateContent({
    model:  "gemini-3.8-flash",
    contents: prompt
  });

  let response = result.text.trim();

  response = response
    .replace(/^```json/i, "")
    .replace(/^```/i, "")
    .replace(/```$/i, "")
    .trim();

  return JSON.parse(response);
}

module.exports = { evaluateResume };
