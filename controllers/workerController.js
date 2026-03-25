// ═══════════════════════════════════════════════════
//  controllers/workerController.js — Worker Management
//  Admin endpoints for viewing and managing workers
// ═══════════════════════════════════════════════════

const Worker = require("../models/Worker");
const Location = require("../models/Location");
const Attendance = require("../models/Attendance");

/**
 * GET /api/workers
 * ─────────────────────────────────────────────────
 * Returns all workers with their last known location
 * Admin/supervisor only
 */
const getAllWorkers = async (req, res) => {
  try {
    const workers = await Worker.find({ isActive: true })
      .select("-password")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: workers.length,
      workers,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch workers",
      error: error.message,
    });
  }
};

/**
 * GET /api/workers/:id
 * ─────────────────────────────────────────────────
 * Get a single worker's details, last location, and today's attendance
 */
const getWorkerById = async (req, res) => {
  try {
    const worker = await Worker.findById(req.params.id)
      .select("-password")
      .populate("assignedZone", "name zoneType");

    if (!worker) {
      return res.status(404).json({
        success: false,
        message: "Worker not found",
      });
    }

    // Get today's attendance
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const attendance = await Attendance.findOne({
      worker: worker._id,
      date: today,
    });

    // Get recent location trail (last 20 points)
    const recentLocations = await Location.find({ worker: worker._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .select("latitude longitude createdAt isSuspicious suspicionReason");

    res.status(200).json({
      success: true,
      worker,
      todayAttendance: attendance || null,
      recentRoute: recentLocations,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch worker",
      error: error.message,
    });
  }
};

/**
 * GET /api/workers/live-locations
 * ─────────────────────────────────────────────────
 * Returns all active workers with their LATEST GPS location
 * Useful for a live map dashboard
 */
const getLiveLocations = async (req, res) => {
  try {
    const workers = await Worker.find({ isActive: true })
      .select("name employeeId department lastLocation profilePhoto")
      .lean(); // .lean() returns plain JS objects (faster)

    // Add suspicious flag based on last location
    const workerIds = workers.map((w) => w._id);

    // Get the latest location for each worker in one query
    const latestLocations = await Location.aggregate([
      { $match: { worker: { $in: workerIds } } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$worker",
          latitude: { $first: "$latitude" },
          longitude: { $first: "$longitude" },
          isSuspicious: { $first: "$isSuspicious" },
          isInsideGeofence: { $first: "$isInsideGeofence" },
          lastSeen: { $first: "$createdAt" },
        },
      },
    ]);

    // Merge location data into worker objects
    const locationMap = {};
    latestLocations.forEach((loc) => {
      locationMap[loc._id.toString()] = loc;
    });

    const workersWithLocations = workers.map((w) => ({
      ...w,
      liveLocation: locationMap[w._id.toString()] || null,
    }));

    res.status(200).json({
      success: true,
      count: workersWithLocations.length,
      workers: workersWithLocations,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch live locations",
      error: error.message,
    });
  }
};

/**
 * GET /api/workers/me
 * ─────────────────────────────────────────────────
 * Get the logged-in worker's own profile
 */
const getMyProfile = async (req, res) => {
  try {
    const worker = await Worker.findById(req.worker._id)
      .select("-password")
      .populate("assignedZone", "name zoneType");

    res.status(200).json({
      success: true,
      worker,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch profile",
      error: error.message,
    });
  }
};

module.exports = { getAllWorkers, getWorkerById, getLiveLocations, getMyProfile };
