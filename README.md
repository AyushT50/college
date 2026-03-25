# 🏗️ Worker Tracking Backend System

A complete backend for tracking workers' GPS locations, verifying geofence zones, detecting fake GPS, and managing attendance — built with **Node.js**, **Express.js**, **MongoDB**, and **Multer**.

---

## 📁 Project Folder Structure

```
worker-tracking-backend/
│
├── server.js              ← Entry point: starts Express + connects MongoDB
├── package.json           ← Dependencies and scripts
├── .env.example           ← Copy to .env and fill in your values
├── .gitignore
│
├── config/
│   └── seed.js            ← Run once to insert sample data for testing
│
├── routes/                ← URL path definitions (thin layer)
│   ├── authRoutes.js      ← /api/auth/login, /api/auth/register
│   ├── locationRoutes.js  ← /api/location
│   ├── attendanceRoutes.js← /api/attendance
│   └── workerRoutes.js    ← /api/workers
│
├── controllers/           ← Business logic for each route
│   ├── authController.js       ← Login/register logic
│   ├── locationController.js   ← GPS save + geofence + fake GPS
│   ├── attendanceController.js ← Check-in/out + photo upload
│   └── workerController.js     ← Worker CRUD + live map feed
│
├── models/                ← MongoDB schema definitions (Mongoose)
│   ├── Worker.js          ← Worker profile, credentials, last location
│   ├── Location.js        ← Every GPS ping with suspicious flags
│   ├── Attendance.js      ← Daily check-in/out records + selfie paths
│   └── Zone.js            ← Geofence zones (polygon or circle)
│
├── services/              ← Reusable business logic modules
│   └── fakeGpsDetector.js ← Jump detection, idle check, speed analysis
│
├── middleware/            ← Express middleware (runs before controllers)
│   ├── authMiddleware.js  ← JWT token verification (protect routes)
│   └── uploadMiddleware.js← Multer config for selfie photo uploads
│
├── utils/                 ← Pure utility/helper functions
│   └── geofence.js        ← Point-in-polygon + Haversine distance
│
└── uploads/               ← Selfie photos saved here by Multer
```

### Folder Purpose Summary

| Folder | Purpose |
|--------|---------|
| `routes/` | Maps URLs to controller functions |
| `controllers/` | Handles request/response logic |
| `models/` | Defines database structure |
| `services/` | Complex logic separated from controllers |
| `middleware/` | Runs before routes (auth checks, file parsing) |
| `utils/` | Pure math/helper functions with no side effects |
| `uploads/` | Stores worker selfie photos on disk |
| `config/` | Setup scripts (seeding, DB config) |

---

## ⚙️ Setup Instructions

### Step 1 — Create project and install dependencies

```bash
# Clone or create the project folder
mkdir worker-tracking-backend
cd worker-tracking-backend

# Initialize Node.js project
npm init -y

# Install production dependencies
npm install express mongoose cors multer bcryptjs jsonwebtoken dotenv

# Install dev dependency (auto-restart on file change)
npm install --save-dev nodemon
```

### Step 2 — Configure environment

```bash
# Copy the example env file
cp .env.example .env

# Edit .env with your values:
# MONGO_URI=mongodb://localhost:27017/worker_tracking
# JWT_SECRET=your_long_random_secret_here
# PORT=5000
```

### Step 3 — Seed the database (first time only)

```bash
node config/seed.js
```

This creates:
- 1 Geofence zone (polygon)
- 2 sample workers + 1 admin account

### Step 4 — Run the server

```bash
# Development (auto-restart)
npm run dev

# Production
npm start
```

Server starts at: `http://localhost:5000`

---

## 🔌 API Reference + Postman Examples

### Base URL: `http://localhost:5000/api`

---

### 1. POST `/auth/register` — Register a new worker

**Headers:** `Content-Type: application/json`

**Request Body:**
```json
{
  "name": "Rajesh Kumar",
  "employeeId": "EMP001",
  "email": "rajesh@example.com",
  "password": "password123",
  "phone": "9876543210",
  "department": "Civil",
  "role": "worker"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Worker registered successfully",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "worker": {
    "_id": "64b123abc...",
    "name": "Rajesh Kumar",
    "employeeId": "EMP001",
    "email": "rajesh@example.com",
    "role": "worker"
  }
}
```

---

### 2. POST `/auth/login` — Worker login

**Headers:** `Content-Type: application/json`

**Request Body:**
```json
{
  "employeeId": "EMP001",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "worker": {
    "_id": "64b123abc...",
    "name": "Rajesh Kumar",
    "employeeId": "EMP001",
    "department": "Civil",
    "role": "worker"
  }
}
```

> 💡 **Copy the `token` value** — you'll need it as a Bearer token in all protected routes.

---

### 3. POST `/location` — Send GPS coordinates *(Protected)*

**Headers:**
```
Content-Type: application/json
Authorization: Bearer <your_token_here>
```

**Request Body:**
```json
{
  "latitude": 18.5210,
  "longitude": 73.8575,
  "accuracy": 8.5,
  "speed": 1.2,
  "deviceTimestamp": "2024-01-15T10:30:00Z"
}
```

**Response (inside zone, clean):**
```json
{
  "success": true,
  "message": "Location saved",
  "locationId": "64b456def...",
  "geofence": {
    "hasZone": true,
    "isInsideGeofence": true,
    "zoneName": "Main Construction Site"
  },
  "alert": null,
  "movement": {
    "distanceFromLastPoint": 42
  }
}
```

**Response (fake GPS detected):**
```json
{
  "success": true,
  "message": "Location saved",
  "locationId": "64b456def...",
  "geofence": {
    "hasZone": true,
    "isInsideGeofence": true,
    "zoneName": "Main Construction Site"
  },
  "alert": {
    "type": "JUMP_DETECTED",
    "message": "Unrealistic GPS jump detected. Possible fake GPS app in use."
  },
  "movement": {
    "distanceFromLastPoint": 8500
  }
}
```

---

### 4. POST `/attendance` — Check-in or Check-out *(Protected)*

**Headers:**
```
Content-Type: application/json
Authorization: Bearer <your_token_here>
```

**Check-in Body:**
```json
{
  "type": "check-in",
  "latitude": 18.5210,
  "longitude": 73.8575
}
```

**Check-in Response:**
```json
{
  "success": true,
  "message": "Check-in recorded successfully",
  "attendance": {
    "id": "64b789ghi...",
    "date": "2024-01-15T00:00:00.000Z",
    "checkIn": {
      "time": "2024-01-15T08:45:00.000Z",
      "latitude": 18.521,
      "longitude": 73.8575,
      "isInsideGeofence": true
    },
    "status": "pending",
    "isInsideGeofence": true,
    "isLate": false
  }
}
```

**Check-out Body:**
```json
{
  "type": "check-out",
  "latitude": 18.5210,
  "longitude": 73.8575
}
```

---

### 5. POST `/attendance/upload-photo` — Upload selfie *(Protected)*

**In Postman:**
- Method: `POST`
- URL: `http://localhost:5000/api/attendance/upload-photo`
- Tab: **Body → form-data**
- Add key `selfie` (type = **File**) → select an image
- Add key `type` (type = Text) → value: `check-in`

**Headers:**
```
Authorization: Bearer <your_token_here>
```
*(Do NOT set Content-Type manually — Postman sets it automatically for form-data)*

**Response:**
```json
{
  "success": true,
  "message": "Selfie uploaded and linked to attendance",
  "photoUrl": "/uploads/selfie-1690000000000-123456789.jpg",
  "attendanceId": "64b789ghi..."
}
```

---

### 6. GET `/workers` — Get all workers *(Admin only)*

**Headers:**
```
Authorization: Bearer <admin_token_here>
```

**Response:**
```json
{
  "success": true,
  "count": 2,
  "workers": [
    {
      "_id": "64b123abc...",
      "name": "Rajesh Kumar",
      "employeeId": "EMP001",
      "department": "Civil",
      "role": "worker",
      "lastLocation": {
        "latitude": 18.521,
        "longitude": 73.8575,
        "timestamp": "2024-01-15T10:30:00.000Z"
      },
      "suspiciousActivityCount": 0
    }
  ]
}
```

---

### 7. GET `/workers/live-locations` — Live map feed *(Admin only)*

Returns all active workers with their latest GPS point for a real-time dashboard.

---

### 8. GET `/location/history` — Worker's GPS trail *(Protected)*

**Query params:** `?limit=50&from=2024-01-01&to=2024-01-31`

---

### 9. GET `/location/suspicious` — Fake GPS alerts *(Admin only)*

Returns all location events flagged as suspicious.

---

## 🔐 Authentication Flow

```
1. Worker logs in → POST /api/auth/login
2. Server returns JWT token (valid 7 days)
3. Worker includes token in every request:
   Header: Authorization: Bearer <token>
4. authMiddleware.js verifies token on protected routes
5. req.worker is populated with worker's DB record
```

---

## 🗺️ End-to-End System Flow

```
Worker Device (Mobile App)
        │
        │  POST /api/location  { lat, lng, accuracy }
        ▼
   Express Server
        │
        ├─ authMiddleware.js → Verify JWT token
        │
        ├─ locationController.js
        │      ├─ Load worker's assigned zone from DB
        │      ├─ utils/geofence.js → isInsideZone()
        │      │        └─ Point-in-polygon algorithm
        │      │
        │      ├─ Load last location from DB
        │      ├─ services/fakeGpsDetector.js → analyzeMovement()
        │      │        ├─ Jump detection (>500m in <5s)
        │      │        ├─ Speed check (>360 km/h)
        │      │        └─ Idle detection (no movement in 30min)
        │      │
        │      ├─ Save Location to MongoDB
        │      └─ Update Worker.lastLocation
        │
        ▼
   MongoDB (worker_tracking DB)
        │
        └─ Collections:
             ├─ workers      ← Profile + lastLocation
             ├─ locations    ← Full GPS history + suspicious flags
             ├─ attendances  ← Daily check-in/out records
             └─ zones        ← Geofence polygon/circle definitions
        │
        ▼
   JSON Response → Worker Device
        {
          geofence: { isInsideGeofence: true },
          alert: null   ← or { type: "JUMP_DETECTED", ... }
        }
```

---

## 🚨 Fake GPS Detection Rules

| Rule | Condition | Flag |
|------|-----------|------|
| Jump Detection | Moved >500m in <5 seconds | `JUMP_DETECTED` |
| Speed Anomaly | Speed >360 km/h | `JUMP_DETECTED` |
| Idle Too Long | <10m movement in 30 minutes | `IDLE_TOO_LONG` |
| Outside Zone | Point not in geofence polygon | `OUTSIDE_GEOFENCE` |

---

## 🧪 Quick Test with curl

```bash
# 1. Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"employeeId":"EMP001","password":"password123"}'

# 2. Send location (replace TOKEN with value from login)
curl -X POST http://localhost:5000/api/location \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer TOKEN" \
  -d '{"latitude":18.5210,"longitude":73.8575,"accuracy":10}'

# 3. Check-in
curl -X POST http://localhost:5000/api/attendance \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer TOKEN" \
  -d '{"type":"check-in","latitude":18.5210,"longitude":73.8575}'
```
