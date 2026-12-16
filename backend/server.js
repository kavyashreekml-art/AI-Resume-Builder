
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");

dotenv.config();

const User = require("./models/User");
const authRoutes = require("./routes/authRoutes");
const resumeRoutes = require("./routes/resumeRoutes");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Uploads folder
const uploadDir = path.join(__dirname, "uploads");

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

app.use("/uploads", express.static(uploadDir));

// Home route
app.get("/", (req, res) => {
  res.send("AI Resume Builder Backend is Running!");
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/resume", resumeRoutes);

// Create Admin automatically
async function createAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.log("Admin credentials not configured in .env");
    return;
  }

  const existingAdmin = await User.findOne({
    email: email.toLowerCase()
  });

  if (!existingAdmin) {
    await User.create({
      name: "Project Admin",
      email: email.toLowerCase(),
      usn: "ADMIN001",
      password: await bcrypt.hash(password, 10),
      role: "admin"
    });

    console.log("Admin account created successfully!");
  } else {
    console.log("Admin account already exists!");
  }
}

// MongoDB connection
mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    console.log("MongoDB connected successfully!");

    await createAdmin();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
  });
