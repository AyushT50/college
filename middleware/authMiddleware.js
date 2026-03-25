// ═══════════════════════════════════════════════════
//  middleware/authMiddleware.js — JWT Authentication
//  Protects routes by verifying the Bearer token
// ═══════════════════════════════════════════════════

const jwt = require("jsonwebtoken");
const Worker = require("../models/Worker");

/**
 * PROTECT MIDDLEWARE
 * ─────────────────────────────────────────────────
 * Use this on any route that requires a logged-in worker
 *
 * How it works:
 *   1. Read token from "Authorization: Bearer <token>" header
 *   2. Verify token signature with JWT_SECRET
 *   3. Load worker from DB and attach to req.worker
 *   4. Call next() to proceed to the actual route handler
 *
 * Usage in routes:
 *   router.post("/location", protect, locationController.saveLocation);
 */
const protect = async (req, res, next) => {
  let token;

  // ── Step 1: Extract token from header ────────────
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.split(" ")[1]; // Get just the token part
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Access denied. No token provided. Please login first.",
    });
  }

  try {
    // ── Step 2: Verify token ──────────────────────
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "secret");
    // decoded = { id: "worker_mongo_id", iat: ..., exp: ... }

    // ── Step 3: Load worker from DB ───────────────
    // This ensures the worker still exists and is active
    const worker = await Worker.findById(decoded.id);

    if (!worker || !worker.isActive) {
      return res.status(401).json({
        success: false,
        message: "Worker not found or account deactivated.",
      });
    }

    // ── Step 4: Attach worker to request ─────────
    req.worker = worker; // Now controllers can use req.worker
    next();
  } catch (err) {
    // Token is invalid or expired
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token. Please login again.",
    });
  }
};

/**
 * ADMIN ONLY MIDDLEWARE
 * ─────────────────────────────────────────────────
 * Use AFTER protect middleware to restrict to admins/supervisors
 * Usage: router.get("/workers", protect, adminOnly, ...)
 */
const adminOnly = (req, res, next) => {
  if (req.worker.role === "admin" || req.worker.role === "supervisor") {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: "Access forbidden. Admin or supervisor role required.",
  });
};

module.exports = { protect, adminOnly };
