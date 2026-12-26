import cors from "cors";
import express from "express";
import { testDatabaseConnection } from "./config/db.js";
import { errorHandler } from "./middleware/errorHandler.js";
import analyticsRoutes from "./routes/analytics.js";
import applicationRoutes from "./routes/applications.js";
import authRoutes from "./routes/auth.js";
import interviewRoutes from "./routes/interviews.js";
import jobAnalyzerRoutes from "./routes/jobAnalyzer.js";
import roadmapRoutes from "./routes/roadmap.js";
import taskRoutes from "./routes/tasks.js";

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
  res.json({
    service: "SkillPilot API",
    status: "running",
    healthCheck: "/api/health",
    frontendUrl: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  });
});

app.get("/api/health", async (_req, res) => {
  try {
    await testDatabaseConnection();
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    res.status(503).json({ status: "degraded", database: error.message });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/roadmap", roadmapRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/interviews", interviewRoutes);
app.use("/api/job-analyses", jobAnalyzerRoutes);
app.use("/api/analytics", analyticsRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: "API route not found." });
});

app.use(errorHandler);

export default app;
