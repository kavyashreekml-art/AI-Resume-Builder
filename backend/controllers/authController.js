
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const createToken = (user) => jwt.sign(
  { id: user._id, role: user.role },
  process.env.JWT_SECRET,
  { expiresIn: "7d" }
);

exports.register = async (req, res) => {
  try {
    const { name, email, usn, password } = req.body;

    if (!name || !email || !usn || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const existing = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { usn: usn.toUpperCase() }]
    });

    if (existing) {
      return res.status(409).json({ message: "Email or USN already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      usn: usn.toUpperCase(),
      password: hashedPassword,
      role: "user"
    });

    res.status(201).json({
      message: "Registration successful",
      token: createToken(user),
      user: { id: user._id, name: user.name, email: user.email, usn: user.usn, role: user.role }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password, role } = req.body;

    const user = await User.findOne({ email: email?.toLowerCase() });

    if (!user || !(await bcrypt.compare(password || "", user.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (role && user.role !== role) {
      return res.status(403).json({ message: "Incorrect login role" });
    }

    res.json({
      message: "Login successful",
      token: createToken(user),
      user: { id: user._id, name: user.name, email: user.email, usn: user.usn, role: user.role }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
