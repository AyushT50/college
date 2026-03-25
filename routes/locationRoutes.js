// ═══════════════════════════════════════════════════
//  routes/locationRoutes.js — GPS Location Routes
// ═══════════════════════════════════════════════════

const express = require("express");
const router = express.Router();
const {
  saveLocation,
  getLocationHistory,
  getSuspiciousLocations,
} = require("../controllers/locationController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

// POST /api/location — Worker sends their GPS coordinates
// Protected: Worker must be logged in
router.post("/", protect, saveLocation);

// GET /api/location/history — Get route history for logged-in worker
// Query params: ?limit=50&from=2024-01-01&to=2024-01-31
router.get("/history", protect, getLocationHistory);

// GET /api/location/suspicious — Admin: see all suspicious events
router.get("/suspicious", protect, adminOnly, getSuspiciousLocations);

module.exports = router;
