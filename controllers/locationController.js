// ═══════════════════════════════════════════════════
//  controllers/locationController.js — GPS Tracking
//  Saves location, checks geofence, detects fake GPS
// ═══════════════════════════════════════════════════

const Location = require("../models/Location");
const Worker = require("../models/Worker");
const Zone = require("../models/Zone");
const { isInsideZone } = require("../utils/geofence");
const { analyzeMovement } = require("../services/fakeGpsDetector");

/**
 * POST /api/location
 * ─────────────────────────────────────────────────
 * Worker's device sends GPS coordinates every N seconds.
 * This endpoint:
 *   1. Validates the data
 *   2. Checks if worker is inside the geofenced zone
 *   3. Detects fake GPS / suspicious movement
 *   4. Saves the location point to the database
 *   5. Updates the worker's lastLocation
 *   6. Returns a response with geofence + alert status
 *
 * Request body:
 * {
 *   "latitude": 18.5204,
 *   "longitude": 73.8567,
 *   "accuracy": 10.5,
 *   "speed": 1.2,
 *   "deviceTimestamp": "2024-01-15T10:30:00Z"
 * }
 */
const saveLocation = async (req, res) => {
  try {
    const { latitude, longitude, accuracy, speed, deviceTimestamp } = req.body;
    const workerId = req.worker._id; // From JWT middleware

    // ── Step 1: Validate required fields ──────────
    if (latitude === undefined || longitude === undefined) {
      return res.status(400).json({
        success: false,
        message: "latitude and longitude are required",
      });
    }

    // ── Step 2: Load worker's assigned zone ────────
    // We need the zone to check geofence
    const worker = await Worker.findById(workerId).populate("assignedZone");
    const zone = worker?.assignedZone || null;

    // ── Step 3: Geofence Check ─────────────────────
    let isInsideGeofence = null;
    if (zone) {
      isInsideGeofence = isInsideZone(latitude, longitude, zone);
    }

    // ── Step 4: Get last location for movement analysis
    const lastLocation = await Location.findOne({ worker: workerId })
      .sort({ createdAt: -1 }) // Get the most recent one
      .limit(1);

    // ── Step 5: Fake GPS Detection ─────────────────
    const newPoint = { latitude, longitude, deviceTimestamp };
    const detection = analyzeMovement(newPoint, lastLocation, isInsideGeofence);

    // ── Step 6: Save location to database ─────────
    const location = await Location.create({
      worker: workerId,
      latitude,
      longitude,
      accuracy: accuracy || null,
      speed: speed || null,
      deviceTimestamp: deviceTimestamp || new Date(),
      isInsideGeofence,
      isSuspicious: detection.isSuspicious,
      suspicionReason: detection.suspicionReason,
      distanceFromLastPoint: detection.distanceFromLastPoint,
    });

    // ── Step 7: Update worker's lastLocation ──────
    await Worker.findByIdAndUpdate(workerId, {
      lastLocation: {
        latitude,
        longitude,
        timestamp: new Date(),
      },
      // Increment suspicious count if detected
      ...(detection.isSuspicious && {
        $inc: { suspiciousActivityCount: 1 },
      }),
    });

    // ── Step 8: Build response ─────────────────────
    const response = {
      success: true,
      message: "Location saved",
      locationId: location._id,
      geofence: {
        hasZone: !!zone,
        isInsideGeofence,
        zoneName: zone?.name || null,
      },
      alert: detection.isSuspicious
        ? {
            type: detection.suspicionReason,
            message: getAlertMessage(detection.suspicionReason),
          }
        : null,
      movement: {
        distanceFromLastPoint: detection.distanceFromLastPoint,
      },
    };

    // Use 200 normally, but flag suspicious with 200 + alert
    res.status(200).json(response);
  } catch (error) {
    console.error("Save location error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to save location",
      error: error.message,
    });
  }
};

/**
 * GET /api/location/history
 * ─────────────────────────────────────────────────
 * Get GPS route history for the logged-in worker
 * Query params: ?limit=50&from=2024-01-01&to=2024-01-15
 */
const getLocationHistory = async (req, res) => {
  try {
    const workerId = req.worker._id;
    const { limit = 100, from, to } = req.query;

    // Build time filter if date range provided
    const filter = { worker: workerId };
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }

    const locations = await Location.find(filter)
      .sort({ createdAt: -1 }) // Newest first
      .limit(parseInt(limit))
      .select("-__v"); // Exclude internal Mongoose field

    res.status(200).json({
      success: true,
      count: locations.length,
      locations,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch location history",
      error: error.message,
    });
  }
};

/**
 * GET /api/location/suspicious
 * ─────────────────────────────────────────────────
 * Get all suspicious location events (admin use)
 */
const getSuspiciousLocations = async (req, res) => {
  try {
    const locations = await Location.find({ isSuspicious: true })
      .populate("worker", "name employeeId department")
      .sort({ createdAt: -1 })
      .limit(100);

    res.status(200).json({
      success: true,
      count: locations.length,
      locations,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch suspicious locations",
      error: error.message,
    });
  }
};

// ── Helper: Human-readable alert messages ────────────
function getAlertMessage(reason) {
  const messages = {
    JUMP_DETECTED: "Unrealistic GPS jump detected. Possible fake GPS app in use.",
    IDLE_TOO_LONG: "Worker has been idle for an extended period.",
    OUTSIDE_GEOFENCE: "Worker is outside the assigned work zone.",
  };
  return messages[reason] || "Suspicious activity detected.";
}

module.exports = { saveLocation, getLocationHistory, getSuspiciousLocations };
