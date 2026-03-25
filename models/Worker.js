// ═══════════════════════════════════════════════════
//  models/Worker.js
//  UPDATED: email is now optional so workers can
//  register with just name + employeeId + password.
// ═══════════════════════════════════════════════════

const mongoose = require("mongoose");
const bcrypt   = require("bcryptjs");

const workerSchema = new mongoose.Schema(
  {
    name: {
      type:     String,
      required: [true, "Worker name is required"],
      trim:     true,
    },

    employeeId: {
      type:     String,
      required: [true, "Employee ID is required"],
      unique:   true,
      trim:     true,
      uppercase: true,
    },

    // ── email is OPTIONAL ────────────────────────
    email: {
      type:      String,
      unique:    true,
      sparse:    true,   // sparse = allow multiple docs with no email
      lowercase: true,
      trim:      true,
    },

    password: {
      type:      String,
      required:  [true, "Password is required"],
      minlength: 6,
      select:    false,  // never returned in queries by default
    },

    phone: {
      type: String,
      trim: true,
    },

    department: {
      type: String,
      trim: true,
    },

    role: {
      type:    String,
      enum:    ["worker", "supervisor", "admin"],
      default: "worker",
    },

    profilePhoto: {
      type:    String,
      default: null,
    },

    isActive: {
      type:    Boolean,
      default: true,
    },

    assignedZone: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     "Zone",
      default: null,
    },

    lastLocation: {
      latitude:  Number,
      longitude: Number,
      timestamp: Date,
    },

    suspiciousActivityCount: {
      type:    Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// ── Hash password before every save ─────────────────
workerSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  const salt   = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// ── Instance method: verify password ────────────────
workerSchema.methods.comparePassword = async function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model("Worker", workerSchema);
