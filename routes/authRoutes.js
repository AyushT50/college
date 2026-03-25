// ═══════════════════════════════════════════════════
//  routes/authRoutes.js — Authentication Routes
// ═══════════════════════════════════════════════════

const express = require("express");
const router = express.Router();
const { login, register } = require("../controllers/authController");

// POST /api/auth/login
// Body: { employeeId, password }
router.post("/login", login);

// POST /api/auth/register  (use only for seeding/admin setup)
// Body: { name, employeeId, email, password, phone, department, role }
router.post("/register", register);

module.exports = router;
