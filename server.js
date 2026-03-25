const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// Create HTTP server
const server = http.createServer(app);

// Socket.io setup
const io = new Server(server, {
  cors: {
    origin: "*"
  }
});

// ==================
// MongoDB Connection
// ==================
mongoose.connect("YOUR_MONGODB_ATLAS_URL", {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => console.log("✅ MongoDB Connected"))
.catch(err => console.log(err));

// ==================
// Schema + Model
// ==================
const WorkerData = mongoose.model("WorkerData", {
  workerId: String,
  lat: Number,
  lon: Number,
  imageUrl: String,
  time: String
});

// ==================
// Socket Connection
// ==================
io.on("connection", (socket) => {
  console.log("🔌 User connected:", socket.id);

  socket.on("disconnect", () => {
    console.log("❌ User disconnected");
  });
});

// ==================
// API: Send Data
// ==================
app.post("/send-data", async (req, res) => {
  try {
    const data = req.body;

    // Save to MongoDB
    const saved = await WorkerData.create(data);

    // Emit to all dashboards
    io.emit("new-data", saved);

    res.json({ message: "✅ Data saved & sent" });

  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "❌ Error saving data" });
  }
});

// ==================
// API: Get All Data
// ==================
app.get("/all-data", async (req, res) => {
  try {
    const data = await WorkerData.find();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: "Error fetching data" });
  }
});

// ==================
// Start Server
// ==================
server.listen(3000, '0.0.0.0', () => {
  console.log("🚀 Server running on port 3000");
});