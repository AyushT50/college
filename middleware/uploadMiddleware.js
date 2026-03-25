// ═══════════════════════════════════════════════════
//  middleware/uploadMiddleware.js
//  UPDATED: Accept ONLY jpg/jpeg. Reject png/webp.
//  Max 5 MB. Stores metadata (GPS + timestamp) from
//  request body alongside the file record.
// ═══════════════════════════════════════════════════

const multer = require("multer");
const path   = require("path");
const fs     = require("fs");

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, "../uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// ── Storage: unique filename per upload ─────────────
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),

  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    // Always save as .jpg regardless of original extension
    cb(null, `selfie-${uniqueSuffix}.jpg`);
  },
});

// ── File Filter: ONLY jpg / jpeg ─────────────────────
// Reject png, webp, gif, bmp — every other format
const fileFilter = (_req, file, cb) => {

  console.log("Uploaded file type:", file.mimetype);
  console.log("Uploaded file name:", file.originalname);

  const allowedMimeTypes = ["image/jpeg", "image/jpg"];

  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only JPG/JPEG images are accepted."), false);
  }
};

// ── Multer instance ──────────────────────────────────
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // Hard cap: 5 MB
    files: 1,                   // Only one file per request
  },
});

// ── Error handler middleware ─────────────────────────
// Must be 4-argument form so Express recognises it as an error handler
const handleUploadError = (err, _req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        success: false,
        message: "File too large. Maximum allowed size is 5 MB.",
      });
    }
    return res.status(400).json({ success: false, message: err.message });
  }
  if (err) {
    // Catches the custom error from fileFilter above
    return res.status(400).json({ success: false, message: err.message });
  }
  next();
};

module.exports = { upload, handleUploadError };
