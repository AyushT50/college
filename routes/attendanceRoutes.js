// ═══════════════════════════════════════════════════
//  routes/attendanceRoutes.js — Attendance Routes
// ═══════════════════════════════════════════════════

const express = require("express");
const router = express.Router();
const {
  markAttendance,
  uploadSelfie,
  getMyAttendance,
} = require("../controllers/attendanceController");
const { protect } = require("../middleware/authMiddleware");
const { upload, handleUploadError } = require("../middleware/uploadMiddleware");

// POST /api/attendance — Check-in or check-out
// Body: { type: "check-in"|"check-out", latitude, longitude }
router.post("/", protect, markAttendance);

// POST /api/attendance/upload-photo — Upload selfie for attendance
// Form data: selfie (file), type (text: "check-in"|"check-out")
router.post(
  "/upload-photo",
  protect,
  upload.fields([
  { name: "selfie", maxCount: 1 }
]), // "selfie" = form field name
  handleUploadError,        // Handles multer errors gracefully
  uploadSelfie
);

// GET /api/attendance/my — Get own attendance history
// Query: ?month=1&year=2024
router.get("/my", protect, getMyAttendance);

module.exports = router;
