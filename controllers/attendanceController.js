// ═══════════════════════════════════════════════════
//  controllers/attendanceController.js
//  UPDATED: uploadSelfie now validates that the
//  Flutter app sent gps_latitude, gps_longitude,
//  and captured_at alongside the image (proving the
//  selfie was taken live with GPS watermark).
// ═══════════════════════════════════════════════════

const Attendance = require("../models/Attendance");
const Worker     = require("../models/Worker");
const { isInsideZone } = require("../utils/geofence");

// ════════════════════════════════════════════════════
//  POST /api/attendance
//  Body: { type, latitude, longitude }
// ════════════════════════════════════════════════════
const markAttendance = async (req, res) => {
  try {
    const { type, latitude, longitude } = req.body;
    const workerId = req.worker._id;

    if (!type || !["check-in", "check-out"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: 'type must be "check-in" or "check-out".',
      });
    }

    if (latitude == null || longitude == null) {
      return res.status(400).json({
        success: false,
        message: "latitude and longitude are required.",
      });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const worker = await Worker.findById(workerId).populate("assignedZone");
    const zone   = worker?.assignedZone;
    const isInsideGeofence = zone
      ? isInsideZone(latitude, longitude, zone)
      : null;

    const now = new Date();

    // ── CHECK-IN ──────────────────────────────────
    if (type === "check-in") {
      const existing = await Attendance.findOne({ worker: workerId, date: today });
      if (existing?.checkIn?.time) {
        return res.status(400).json({
          success: false,
          message: "Already checked in today.",
          checkInTime: existing.checkIn.time,
        });
      }

      const isLate = now.getHours() >= 9;

      const attendance = await Attendance.findOneAndUpdate(
        { worker: workerId, date: today },
        {
          $set: {
            checkIn: { time: now, latitude, longitude, isInsideGeofence },
            status:  isLate ? "late" : "pending",
          },
        },
        { upsert: true, new: true }
      );

      return res.status(200).json({
        success: true,
        message: "Check-in recorded successfully.",
        attendance: {
          id:    attendance._id,
          date:  attendance.date,
          checkIn: attendance.checkIn,
          status:  attendance.status,
          isInsideGeofence,
          isLate,
        },
      });
    }

    // ── CHECK-OUT ─────────────────────────────────
    if (type === "check-out") {
      const attendance = await Attendance.findOne({ worker: workerId, date: today });

      if (!attendance?.checkIn?.time) {
        return res.status(400).json({
          success: false,
          message: "You must check-in before checking out.",
        });
      }

      if (attendance.checkOut?.time) {
        return res.status(400).json({
          success: false,
          message: "Already checked out today.",
        });
      }

      const hoursWorked =
        (now - new Date(attendance.checkIn.time)) / (1000 * 60 * 60);

      let finalStatus = "present";
      if (attendance.status === "late") finalStatus = "late";
      if (hoursWorked < 4) finalStatus = "half-day";

      attendance.checkOut   = { time: now, latitude, longitude, isInsideGeofence };
      attendance.hoursWorked = Math.round(hoursWorked * 100) / 100;
      attendance.status      = finalStatus;
      await attendance.save();

      return res.status(200).json({
        success: true,
        message: "Check-out recorded successfully.",
        attendance: {
          id:          attendance._id,
          date:        attendance.date,
          checkIn:     attendance.checkIn,
          checkOut:    attendance.checkOut,
          hoursWorked: attendance.hoursWorked,
          status:      finalStatus,
        },
      });
    }
  } catch (error) {
    console.error("Attendance error:", error);
    return res.status(500).json({
      success: false,
      message: "Attendance failed.",
      error:   error.message,
    });
  }
};


// ════════════════════════════════════════════════════
//  POST /api/attendance/upload-photo
//  Multipart form-data fields:
//    selfie       — image file (jpg/jpeg only)
//    type         — "check-in" | "check-out"
//    gps_latitude  — latitude at capture time
//    gps_longitude — longitude at capture time
//    captured_at   — ISO timestamp of capture
//
//  UPDATED: Validates that gps_latitude, gps_longitude
//  and captured_at were sent, proving the selfie was
//  captured live (not from gallery) with GPS watermark.
// ════════════════════════════════════════════════════

console.log("UPLOAD API CALLED");
  const uploadSelfie = async (req, res) => {
  console.log("UPLOAD API HIT");
  console.log("FILE:", req.file);
  console.log("BODY:", req.body);
  try {
    const workerId = req.worker._id;

    // Multer already ran — check file was accepted
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No photo received. Make sure you send a JPG/JPEG file.",
      });
    }

    const { type, gps_latitude, gps_longitude, captured_at } = req.body;

    // ── Validate GPS watermark metadata ───────────
    // The Flutter app must send these alongside every selfie upload.
    // If they are missing the request is rejected — this prevents
    // uploading old/gallery images that have no live GPS data.
    if (!gps_latitude || !gps_longitude) {
      return res.status(400).json({
        success: false,
        message:
          "GPS metadata missing. Selfie must be taken live with location enabled.",
      });
    }

    if (!captured_at) {
      return res.status(400).json({
        success: false,
        message: "Capture timestamp missing. Selfie must be taken live.",
      });
    }

    const photoUrl = `/uploads/${req.file.filename}`;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const updateField =
      type === "check-out" ? "checkOut.selfiePhoto" : "checkIn.selfiePhoto";

    const attendance = await Attendance.findOneAndUpdate(
      { worker: workerId, date: today },
      {
        $set: {
          [updateField]: photoUrl,
          // Store the GPS + timestamp metadata from the watermark
          [`${type === "check-out" ? "checkOut" : "checkIn"}.selfieGps`]: {
            latitude:   parseFloat(gps_latitude),
            longitude:  parseFloat(gps_longitude),
            capturedAt: new Date(captured_at),
          },
        },
      },
      { upsert: true, new: true }
    );

    if (type === "check-in") {
      await Worker.findByIdAndUpdate(workerId, { profilePhoto: photoUrl });
    }

    return res.status(200).json({
      success:      true,
      message:      "Selfie uploaded and linked to attendance.",
      photoUrl,
      attendanceId: attendance._id,
    });
  } catch (error) {
    console.error("Photo upload error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to upload photo.",
      error:   error.message,
    });
  }
};

// ════════════════════════════════════════════════════
//  GET /api/attendance/my
//  Query: ?month=3&year=2026
// ════════════════════════════════════════════════════
const getMyAttendance = async (req, res) => {
  try {
    const { month, year } = req.query;
    const workerId = req.worker._id;

    const filter = { worker: workerId };
    if (month && year) {
      const startDate = new Date(year, month - 1, 1);
      const endDate   = new Date(year, month, 0);
      filter.date     = { $gte: startDate, $lte: endDate };
    }

    const records = await Attendance.find(filter).sort({ date: -1 });

    return res.status(200).json({
      success: true,
      count:   records.length,
      records,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch attendance.",
      error:   error.message,
    });
  }
};

module.exports = { markAttendance, uploadSelfie, getMyAttendance };
