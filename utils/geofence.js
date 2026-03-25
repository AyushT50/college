// ═══════════════════════════════════════════════════
//  utils/geofence.js — Geofencing Utility Functions
//  Point-in-polygon algorithm + circle zone check
// ═══════════════════════════════════════════════════

/**
 * POINT-IN-POLYGON ALGORITHM
 * ─────────────────────────────────────────────────
 * Uses the "Ray Casting" method:
 *   - Cast a ray from the point to the right (→)
 *   - Count how many times it crosses polygon edges
 *   - Odd crossings = inside, Even crossings = outside
 *
 * @param {number} lat - Latitude of the point to check
 * @param {number} lng - Longitude of the point to check
 * @param {Array}  polygon - Array of {latitude, longitude} objects
 * @returns {boolean} true if point is inside polygon
 */
function isPointInPolygon(lat, lng, polygon) {
  if (!polygon || polygon.length < 3) {
    // A polygon needs at least 3 vertices
    return false;
  }

  let inside = false;
  const n = polygon.length;

  // Loop through each edge of the polygon
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = polygon[i].longitude;
    const yi = polygon[i].latitude;
    const xj = polygon[j].longitude;
    const yj = polygon[j].latitude;

    // Check if the ray from our point crosses this edge
    const intersect =
      yi > lat !== yj > lat && // Edge straddles the horizontal ray
      lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi; // Intersection is to the right

    if (intersect) inside = !inside; // Toggle inside/outside
  }

  return inside;
}

/**
 * CIRCLE ZONE CHECK
 * ─────────────────────────────────────────────────
 * Checks if a point is within a circular radius
 * Uses the Haversine formula for accurate Earth distance
 *
 * @param {number} lat - Point latitude
 * @param {number} lng - Point longitude
 * @param {number} centerLat - Circle center latitude
 * @param {number} centerLng - Circle center longitude
 * @param {number} radiusMeters - Circle radius in meters
 * @returns {boolean}
 */
function isPointInCircle(lat, lng, centerLat, centerLng, radiusMeters) {
  const distance = calculateDistanceMeters(lat, lng, centerLat, centerLng);
  return distance <= radiusMeters;
}

/**
 * HAVERSINE DISTANCE FORMULA
 * ─────────────────────────────────────────────────
 * Calculates the real-world distance between two GPS points
 * Accounts for the curvature of the Earth
 *
 * @param {number} lat1 - First point latitude
 * @param {number} lng1 - First point longitude
 * @param {number} lat2 - Second point latitude
 * @param {number} lng2 - Second point longitude
 * @returns {number} Distance in METERS
 */
function calculateDistanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000; // Earth's radius in meters
  const toRad = (deg) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Returns meters
}

/**
 * UNIFIED ZONE CHECK
 * ─────────────────────────────────────────────────
 * Checks if a point is inside a zone (handles both polygon & circle)
 *
 * @param {number} lat
 * @param {number} lng
 * @param {Object} zone - Zone document from MongoDB
 * @returns {boolean}
 */
function isInsideZone(lat, lng, zone) {
  if (!zone) return false;

  if (zone.zoneType === "circle" && zone.circle) {
    return isPointInCircle(
      lat,
      lng,
      zone.circle.centerLatitude,
      zone.circle.centerLongitude,
      zone.circle.radiusMeters
    );
  }

  if (zone.zoneType === "polygon" && zone.polygon) {
    return isPointInPolygon(lat, lng, zone.polygon);
  }

  return false;
}

module.exports = {
  isPointInPolygon,
  isPointInCircle,
  calculateDistanceMeters,
  isInsideZone,
};
