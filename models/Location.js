// ═══════════════════════════════════════════════════
//  models/Location.js — GPS Location Database Model
//  Stores every GPS ping from a worker's device
// ═══════════════════════════════════════════════════

const mongoose = require("mongoose");

const locationSchema = new mongoose.Schema(
  {
    // ── Which worker sent this location ────────────
    worker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Worker",
      required: true,
      index: true, // Index for fast queries by worker
    },

    // ── GPS Coordinates ─────────────────────────────
    latitude: {
      type: Number,
      required: [true, "Latitude is required"],
      min: -90,
      max: 90,
    },

    longitude: {
      type: Number,
      required: [true, "Longitude is required"],
      min: -180,
      max: 180,
    },

    // ── Accuracy from device GPS ────────────────────
    // Lower number = more accurate (in meters)
    accuracy: {
      type: Number,
      default: null,
    },

    // ── Speed from device (meters/second) ──────────
    speed: {
      type: Number,
      default: null,
    },

    // ── Device timestamp ────────────────────────────
    // The time when the GPS reading was taken on the device
    deviceTimestamp: {
      type: Date,
      default: Date.now,
    },

    // ── Geofence Status ─────────────────────────────
    isInsideGeofence: {
      type: Boolean,
      default: null, // null = not checked yet
    },

    // ── Fake GPS Detection ──────────────────────────
    isSuspicious: {
      type: Boolean,
      default: false,
    },

    suspicionReason: {
      type: String,
      enum: [
        "JUMP_DETECTED",    // Moved too far too fast
        "IDLE_TOO_LONG",    // Hasn't moved in a long time
        "OUTSIDE_GEOFENCE", // Outside the assigned zone
        null,
      ],
      default: null,
    },

    // ── Distance from last point (meters) ───────────
    // Calculated at insert time for jump detection
    distanceFromLastPoint: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true, // createdAt = when server received the point
  }
);

// ── Compound Index ───────────────────────────────────
// Optimizes queries like: "get all locations for worker X, sorted by time"
locationSchema.index({ worker: 1, createdAt: -1 });

module.exports = mongoose.model("Location", locationSchema);
