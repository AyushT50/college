// ═══════════════════════════════════════════════════
//  controllers/authController.js
//  UPDATED: register() no longer requires email.
//  Workers only need: name, employeeId, password,
//  department. email is optional.
// ═══════════════════════════════════════════════════

const jwt    = require("jsonwebtoken");
const Worker = require("../models/Worker");

// ── Token generator ──────────────────────────────────
const generateToken = (workerId) =>
  jwt.sign(
    { id: workerId },
    process.env.JWT_SECRET || "changeme_in_production",
    { expiresIn: "7d" }
  );

// ── Safe worker payload (never expose password) ──────
const safeWorker = (w) => ({
  _id:          w._id,
  name:         w.name,
  employeeId:   w.employeeId,
  email:        w.email   || null,
  department:   w.department || null,
  role:         w.role,
  profilePhoto: w.profilePhoto || null,
});

// ════════════════════════════════════════════════════
//  POST /api/auth/register
//  Body: { name, employeeId, password, department }
//  email is optional.
// ════════════════════════════════════════════════════
const register = async (req, res) => {
  try {
    const { name, employeeId, password, department, email, phone, role } =
      req.body;

    // ── Required field validation ─────────────────
    if (!name || !employeeId || !password) {
      return res.status(400).json({
        success: false,
        message: "name, employeeId and password are required.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters.",
      });
    }

    // ── Check uniqueness of employeeId ────────────
    const byEmpId = await Worker.findOne({ employeeId });
    if (byEmpId) {
      return res.status(400).json({
        success: false,
        message: `Employee ID "${employeeId}" is already registered.`,
      });
    }

    // Check email uniqueness only when provided
    if (email) {
      const byEmail = await Worker.findOne({ email: email.toLowerCase() });
      if (byEmail) {
        return res.status(400).json({
          success: false,
          message: "An account with this email already exists.",
        });
      }
    }

    // ── Create worker ─────────────────────────────
    // Password hashed by pre-save hook in Worker model
    const worker = await Worker.create({
      name:       name.trim(),
      employeeId: employeeId.trim().toUpperCase(),
      password,
      department: department?.trim() || null,
      email:      email?.toLowerCase().trim() || undefined,
      phone:      phone?.trim()      || undefined,
      role:       role               || "worker",
    });

    const token = generateToken(worker._id);

    return res.status(201).json({
      success: true,
      message: "Worker registered successfully.",
      token,
      worker: safeWorker(worker),
    });
  } catch (error) {
    console.error("Register error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error during registration.",
      error:   error.message,
    });
  }
};

// ════════════════════════════════════════════════════
//  POST /api/auth/login
//  Body: { employeeId, password }
// ════════════════════════════════════════════════════
const login = async (req, res) => {
  try {
    const { employeeId, password } = req.body;

    if (!employeeId || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide both employeeId and password.",
      });
    }

    // select("+password") re-includes the hidden password field
    const worker = await Worker.findOne({
      employeeId: employeeId.trim().toUpperCase(),
    }).select("+password");

    if (!worker) {
      return res.status(401).json({
        success: false,
        message: "Invalid employee ID or password.",
      });
    }

    if (!worker.isActive) {
      return res.status(401).json({
        success: false,
        message: "Your account is deactivated. Contact your supervisor.",
      });
    }

    const isPasswordCorrect = await worker.comparePassword(password);
    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: "Invalid employee ID or password.",
      });
    }

    const token = generateToken(worker._id);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      worker: safeWorker(worker),
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error during login.",
      error:   error.message,
    });
  }
};

module.exports = { login, register };
