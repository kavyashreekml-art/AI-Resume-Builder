
const express = require("express");
const router = express.Router();

const multer = require("multer");
const path = require("path");
const fs = require("fs");

const {
  protect,
  adminOnly
} = require("../middleware/authMiddleware");

const {
  uploadResume,
  getMyResume,
  getAllResumes,
  downloadResume,
  generateSummary,
  evaluateMyResume
} = require("../controllers/resumeController");

const uploadDir = path.join(__dirname, "..", "uploads");

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, Date.now() + "-" + safeName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed"));
    }
  }
});

// Student routes
router.post("/upload", protect, upload.single("resume"), uploadResume);
router.get("/my", protect, getMyResume);
router.post("/evaluate/:id", protect, evaluateMyResume);

// Admin routes
router.get("/all", protect, adminOnly, getAllResumes);
router.get("/download/:id", protect, downloadResume);
router.post("/summary/:id", protect, adminOnly, generateSummary);

module.exports = router;
