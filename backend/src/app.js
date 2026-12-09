
import express from "express";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import cors from "cors";

import { corsOptions } from "./config/cors.js";
import connectToSocket from "./controllers/socketManager.js";
import userRoutes from "./routes/users.routes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();
if (!process.env.MONGO_URI) {
  dotenv.config({ path: path.resolve(__dirname, "../../.env") });
}

const app = express();
const server = createServer(app);

const PORT = process.env.PORT || 5000;

app.set("trust proxy", 1);

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

app.use(cors(corsOptions));

app.use(express.json({ limit: "40kb" }));
app.use(express.urlencoded({
  limit: "40kb",
  extended: true
}));

app.use("/api/v1/users", userRoutes);

app.get("/", (req, res) => {
  res.status(200).send("Meetora Backend is Running Successfully!");
});

app.get("/home", (req, res) => {
  res.status(200).send("Welcome to Meetora Backend");
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Meetora backend is running",
    dbConnected: mongoose.connection.readyState === 1
  });
});

app.use((err, req, res, next) => {
  if (err && err.message === "CORS: Origin not allowed") {
    return res.status(403).json({
      success: false,
      message: "CORS: Origin not allowed"
    });
  }

  console.error("Unhandled Server Error:", err);
  return res.status(500).json({
    success: false,
    message: "Internal server error"
  });
});

const start = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing");
    }

    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected successfully");

    connectToSocket(server);

    server.listen(PORT, "0.0.0.0", () => {
      console.log(`Backend running on port ${PORT}`);
    });

  } catch (error) {
    console.error("Server startup error:", error);
    process.exit(1);
  }
};

start();
