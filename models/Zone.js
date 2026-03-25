// ═══════════════════════════════════════════════════
//  models/Zone.js — Geofence Zone Model
//  Defines allowed work areas as polygon coordinates
// ═══════════════════════════════════════════════════

const mongoose = require("mongoose");

const zoneSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      // e.g., "Factory Floor A", "Construction Site North"
    },

    description: {
      type: String,
      trim: true,
    },

    // ── Polygon Boundary ─────────────────────────────
    // Array of {lat, lng} points that form a closed polygon
    // The system automatically closes it (first point = last point)
    // Example: A square zone around a building
    polygon: [
      {
        latitude: { type: Number, required: true },
        longitude: { type: Number, required: true },
      },
    ],

    // ── Simple Circle Zone (alternative to polygon) ──
    // Useful for small circular zones (e.g., radius around a site)
    circle: {
      centerLatitude: { type: Number, default: null },
      centerLongitude: { type: Number, default: null },
      radiusMeters: { type: Number, default: null },
    },

    zoneType: {
      type: String,
      enum: ["polygon", "circle"],
      default: "polygon",
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Zone", zoneSchema);
