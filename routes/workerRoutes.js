// ═══════════════════════════════════════════════════
//  routes/workerRoutes.js — Worker Management Routes
// ═══════════════════════════════════════════════════

const express = require("express");
const router = express.Router();
const {
  getAllWorkers,
  getWorkerById,
  getLiveLocations,
  getMyProfile,
} = require("../controllers/workerController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

// GET /api/workers/me — Logged-in worker's own profile
router.get("/me", protect, getMyProfile);

// GET /api/workers/live-locations — Live map feed (admin)
router.get("/live-locations", protect, adminOnly, getLiveLocations);

// GET /api/workers — All workers list (admin)
router.get("/", protect, adminOnly, getAllWorkers);

// GET /api/workers/:id — Single worker detail (admin)
router.get("/:id", protect, adminOnly, getWorkerById);

module.exports = router;
