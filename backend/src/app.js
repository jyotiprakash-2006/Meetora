
import express from "express";
import { createServer } from "node:http";
import dotenv from "dotenv";
import mongoose from "mongoose";
import cors from "cors";

import connectToSocket from "./controllers/socketManager.js";
import userRoutes from "./routes/users.routes.js";

dotenv.config();

const app = express();
const server = createServer(app);

const PORT = process.env.PORT || 5000;

// Allow frontend connections
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  "http://10.193.99.171:5173",
  "http://10.193.99.171:3000"
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("CORS: Origin not allowed"));
    }
  },
  credentials: true
}));

app.use(express.json({ limit: "40kb" }));
app.use(express.urlencoded({
  limit: "40kb",
  extended: true
}));

// API routes
app.use("/api/v1/users", userRoutes);

app.get("/home", (req, res) => {
  res.status(200).send("Welcome to Meetora Backend");
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Meetora backend is running"
  });
});

// Start server
const start = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing");
    }

    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected successfully");

    // Initialize Socket.IO
    connectToSocket(server);

    server.listen(PORT, "0.0.0.0", () => {
      console.log(`Backend running on http://10.193.99.171:${PORT}`);
    });

  } catch (error) {
    console.error("Server startup error:", error);
    process.exit(1);
  }
};

start();
