// ═══════════════════════════════════════════════════
//  models/Attendance.js
//  UPDATED: checkIn and checkOut now include a
//  selfieGps sub-document to store the GPS coordinates
//  and timestamp from the live selfie watermark.
// ═══════════════════════════════════════════════════

const mongoose = require("mongoose");

// Reusable sub-schema for GPS captured with selfie
const selfieGpsSchema = new mongoose.Schema(
  {
    latitude:   { type: Number },
    longitude:  { type: Number },
    capturedAt: { type: Date },
  },
  { _id: false }
);

const checkDetailSchema = new mongoose.Schema(
  {
    time:             { type: Date,    default: null },
    latitude:         { type: Number,  default: null },
    longitude:        { type: Number,  default: null },
    isInsideGeofence: { type: Boolean, default: null },
    selfiePhoto:      { type: String,  default: null },
    // ── NEW: GPS metadata from the live selfie watermark ──
    selfieGps:        { type: selfieGpsSchema, default: null },
  },
  { _id: false }
);

const attendanceSchema = new mongoose.Schema(
  {
    worker: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      "Worker",
      required: true,
      index:    true,
    },

    date: {
      type:     Date,
      required: true,
    },

    checkIn:  { type: checkDetailSchema, default: () => ({}) },
    checkOut: { type: checkDetailSchema, default: () => ({}) },

    status: {
      type:    String,
      enum:    ["present", "absent", "late", "half-day", "pending"],
      default: "pending",
    },

    hoursWorked: { type: Number, default: null },
    remarks:     { type: String, default: null },
  },
  { timestamps: true }
);

// One attendance record per worker per day
attendanceSchema.index({ worker: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("Attendance", attendanceSchema);
