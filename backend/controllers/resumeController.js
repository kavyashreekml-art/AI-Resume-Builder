
const Resume = require("../models/Resume");
const pdf = require("pdf-parse");
const fs = require("fs");
const path = require("path");
const { evaluateResume } = require("../services/geminiService");
const { GoogleGenAI } = require("@google/genai");

// STUDENT: Upload Resume
exports.uploadResume = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please select a PDF resume."
      });
    }

    const resume = await Resume.create({
      user: req.user.id,
      originalName: req.file.originalname,
      filename: req.file.filename,
      path: req.file.path
    });

    res.status(201).json({
      message: "Resume uploaded successfully",
      resume
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// STUDENT: Get Only Own Resume
exports.getMyResume = async (req, res) => {
  try {
    const resume = await Resume.findOne({
      user: req.user.id
    }).sort({ uploadedAt: -1 });

    res.json({ resume });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// ADMIN: Get All Resumes
exports.getAllResumes = async (req, res) => {
  try {
    const resumes = await Resume.find()
      .populate("user", "name email usn")
      .sort({ uploadedAt: -1 });

    res.json({ resumes });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// DOWNLOAD RESUME
exports.downloadResume = async (req, res) => {
  try {
    const resume = await Resume.findById(req.params.id);

    if (!resume) {
      return res.status(404).json({
        message: "Resume not found"
      });
    }

    if (
      req.user.role !== "admin" &&
      String(resume.user) !== req.user.id
    ) {
      return res.status(403).json({
        message: "Access denied"
      });
    }

    const fullPath = path.resolve(resume.path);

    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({
        message: "Resume file not found"
      });
    }

    res.download(fullPath, resume.originalName);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// ADMIN: Generate Gemini Summary
exports.generateSummary = async (req, res) => {
  try {
    const resume = await Resume.findById(req.params.id);

    if (!resume) {
      return res.status(404).json({
        message: "Resume not found"
      });
    }

    const fullPath = path.resolve(resume.path);

    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({
        message: "Resume PDF missing"
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        message: "GEMINI_API_KEY is missing"
      });
    }

    const parsed = await pdf(fs.readFileSync(fullPath));
    const resumeText = (parsed.text || "").slice(0, 18000);

    if (!resumeText.trim()) {
      return res.status(400).json({
        message: "Could not extract text from PDF"
      });
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY
    });

    const result = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
      contents: `
        Prepare a professional resume summary.
        Include candidate overview, skills, education,
        experience, projects, strengths and improvements.

        Use only the provided resume information.

        RESUME:
        ${resumeText}
      `
    });

    resume.summary = result.text || "";
    await resume.save();

    res.json({
      message: "AI summary generated successfully",
      summary: resume.summary
    });
  } catch (error) {
    console.error("Summary Error:", error);
    res.status(500).json({
      message: error.message
    });
  }
};


// STUDENT: Gemini AI Resume Evaluation
exports.evaluateMyResume = async (req, res) => {
  try {
    const resume = await Resume.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!resume) {
      return res.status(404).json({
        message: "Your resume was not found"
      });
    }

    const fullPath = path.resolve(resume.path);

    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({
        message: "Resume PDF missing"
      });
    }

    const parsed = await pdf(fs.readFileSync(fullPath));
    const resumeText = (parsed.text || "").slice(0, 18000);

    if (!resumeText.trim()) {
      return res.status(400).json({
        message: "Could not extract text from PDF"
      });
    }

    const evaluation = await evaluateResume(resumeText);

    const ratingFields = [
      "overallRating",
      "technicalSkillsRating",
      "educationRating",
      "projectsRating",
      "experienceRating",
      "presentationRating"
    ];

    for (const field of ratingFields) {
      const value = evaluation[field];

      if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        value < 0 ||
        value > 100
      ) {
        return res.status(502).json({
          message: `Invalid AI evaluation value: ${field}`
        });
      }
    }

    resume.overallRating = evaluation.overallRating;
    resume.grade = evaluation.grade;
    resume.technicalSkillsRating = evaluation.technicalSkillsRating;
    resume.educationRating = evaluation.educationRating;
    resume.projectsRating = evaluation.projectsRating;
    resume.experienceRating = evaluation.experienceRating;
    resume.presentationRating = evaluation.presentationRating;
    resume.candidateOverview = evaluation.candidateOverview;
    resume.technicalSkills = evaluation.technicalSkills;
    resume.strengths = evaluation.strengths;
    resume.weaknesses = evaluation.weaknesses;
    resume.missingSkills = evaluation.missingSkills;
    resume.improvementSuggestions = evaluation.improvementSuggestions;
    resume.detailedExplanation = evaluation.detailedExplanation;
    resume.evaluatedAt = new Date();

    await resume.save();

    res.json({
      message: "Gemini AI Resume Evaluation completed!",
      evaluation
    });
  } catch (error) {
    console.error("Resume Evaluation Error:", error);

    res.status(500).json({
      message: error.message || "Resume evaluation failed"
    });
  }
};
