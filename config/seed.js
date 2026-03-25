// ═══════════════════════════════════════════════════
//  config/seed.js — Database Seeder
//  Run: node config/seed.js
//  Creates sample workers and a geofence zone for testing
// ═══════════════════════════════════════════════════

const mongoose = require("mongoose");
const Worker = require("../models/Worker");
const Zone = require("../models/Zone");
require("dotenv").config();

const MONGO_URI =
  process.env.MONGO_URI || "mongodb://localhost:27017/worker_tracking";

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("✅ Connected to MongoDB");

    // ── Clear existing data ────────────────────────
    await Worker.deleteMany({});
    await Zone.deleteMany({});
    console.log("🗑️  Cleared existing data");

    // ── Create a geofence zone ─────────────────────
    // This is a sample polygon around a fictional site
    // Replace with your real coordinates
    const zone = await Zone.create({
      name: "Main Construction Site",
      description: "Primary work zone — Building A perimeter",
      zoneType: "polygon",
      polygon: [
        { latitude: 18.5200, longitude: 73.8560 },
        { latitude: 18.5220, longitude: 73.8560 },
        { latitude: 18.5220, longitude: 73.8590 },
        { latitude: 18.5200, longitude: 73.8590 },
        // The algorithm auto-closes (last → first)
      ],
    });
    console.log(`📍 Zone created: ${zone.name}`);

    // ── Create sample workers ──────────────────────
    const workers = await Worker.create([
      {
        name: "Rajesh Kumar",
        employeeId: "EMP001",
        email: "rajesh@example.com",
        password: "password123",
        phone: "9876543210",
        department: "Civil",
        role: "worker",
        assignedZone: zone._id,
      },
      {
        name: "Priya Sharma",
        employeeId: "EMP002",
        email: "priya@example.com",
        password: "password123",
        phone: "9876543211",
        department: "Electrical",
        role: "worker",
        assignedZone: zone._id,
      },
      {
        name: "Admin User",
        employeeId: "ADMIN01",
        email: "admin@example.com",
        password: "admin123",
        phone: "9000000000",
        department: "Management",
        role: "admin",
        assignedZone: zone._id,
      },
    ]);

    console.log(`👷 Created ${workers.length} workers:`);
    workers.forEach((w) =>
      console.log(`   - ${w.name} (${w.employeeId}) | password: password123`)
    );

    console.log("\n✅ Seeding complete! You can now test the APIs.");
    console.log("\nTest credentials:");
    console.log("  Worker:  employeeId=EMP001, password=password123");
    console.log("  Admin:   employeeId=ADMIN01, password=admin123");
  } catch (err) {
    console.error("❌ Seeding failed:", err.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

seed();
