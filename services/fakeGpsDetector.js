// ═══════════════════════════════════════════════════
//  services/fakeGpsDetector.js — Fake GPS Detection
//  Detects suspicious movement patterns
// ═══════════════════════════════════════════════════

const { calculateDistanceMeters } = require("../utils/geofence");

// ── Detection Thresholds ─────────────────────────────
const THRESHOLDS = {
  // If a worker moves more than 500m within 5 seconds → fake GPS
  MAX_SPEED_METERS_PER_SECOND: 100, // 100 m/s = 360 km/h (impossible on foot)
  JUMP_DISTANCE_METERS: 500,        // 500m jump threshold
  JUMP_TIME_SECONDS: 5,             // Within 5 seconds

  // If worker hasn't moved more than 10m in 30 minutes → idle
  IDLE_THRESHOLD_METERS: 10,        // Less than 10 meters of movement
  IDLE_THRESHOLD_MINUTES: 30,       // Within 30 minutes = idle
};

/**
 * MAIN DETECTION FUNCTION
 * ─────────────────────────────────────────────────
 * Analyzes a new GPS point against the worker's last known location
 *
 * @param {Object} newPoint   - { latitude, longitude, deviceTimestamp }
 * @param {Object} lastPoint  - Last Location document from DB (or null)
 * @param {boolean} isInsideGeofence - Whether new point is in zone
 *
 * @returns {Object} { isSuspicious, reason, distance, timeDiff }
 */
function analyzeMovement(newPoint, lastPoint, isInsideGeofence) {
  const result = {
    isSuspicious: false,
    suspicionReason: null,
    distanceFromLastPoint: 0,
    timeDiffSeconds: 0,
  };

  // ── Rule 3: Outside Geofence ──────────────────────
  if (isInsideGeofence === false) {
    result.isSuspicious = true;
    result.suspicionReason = "OUTSIDE_GEOFENCE";
    // Don't return yet — still calculate distance for record keeping
  }

  // If no previous point, nothing more to check
  if (!lastPoint) return result;

  // ── Calculate distance and time difference ────────
  const distance = calculateDistanceMeters(
    newPoint.latitude,
    newPoint.longitude,
    lastPoint.latitude,
    lastPoint.longitude
  );

  const newTime = new Date(newPoint.deviceTimestamp || new Date());
  const lastTime = new Date(lastPoint.deviceTimestamp || lastPoint.createdAt);
  const timeDiffMs = newTime - lastTime;
  const timeDiffSeconds = timeDiffMs / 1000;

  result.distanceFromLastPoint = Math.round(distance);
  result.timeDiffSeconds = timeDiffSeconds;

  // ── Rule 1: Jump Detection ────────────────────────
  // Worker moved >500m in <5 seconds — physically impossible on foot
  if (
    distance > THRESHOLDS.JUMP_DISTANCE_METERS &&
    timeDiffSeconds > 0 &&
    timeDiffSeconds < THRESHOLDS.JUMP_TIME_SECONDS
  ) {
    result.isSuspicious = true;
    result.suspicionReason = "JUMP_DETECTED";
    console.log(
      `⚠️  Jump detected: ${Math.round(distance)}m in ${timeDiffSeconds.toFixed(1)}s`
    );
    return result;
  }

  // ── Rule 2: Speed Check ───────────────────────────
  // Speed = distance / time. If unrealistically fast → suspicious
  if (timeDiffSeconds > 0) {
    const speedMps = distance / timeDiffSeconds; // meters per second
    if (speedMps > THRESHOLDS.MAX_SPEED_METERS_PER_SECOND) {
      result.isSuspicious = true;
      result.suspicionReason = "JUMP_DETECTED";
      console.log(`⚠️  Speed anomaly: ${(speedMps * 3.6).toFixed(1)} km/h`);
      return result;
    }
  }

  // ── Rule 4: Idle Detection ────────────────────────
  // Worker barely moved in a long time
  const timeDiffMinutes = timeDiffSeconds / 60;
  if (
    distance < THRESHOLDS.IDLE_THRESHOLD_METERS &&
    timeDiffMinutes > THRESHOLDS.IDLE_THRESHOLD_MINUTES
  ) {
    result.isSuspicious = true;
    result.suspicionReason = "IDLE_TOO_LONG";
    console.log(
      `⚠️  Idle: Only ${Math.round(distance)}m in ${timeDiffMinutes.toFixed(0)} minutes`
    );
  }

  return result;
}

module.exports = { analyzeMovement, THRESHOLDS };
