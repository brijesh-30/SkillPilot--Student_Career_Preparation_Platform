import bcrypt from "bcryptjs";
import express from "express";
import jwt from "jsonwebtoken";
import pool from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { recordUserActivity } from "../utils/activityLogger.js";

const router = express.Router();

function computeInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "SP";
  return parts
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    college: row.college,
    targetGoal: row.target_goal,
    targetRole: row.target_role,
    targetDate: row.target_date,
    initials: row.initials,
  };
}

function signToken(user) {
  const secret = process.env.JWT_SECRET || "skillpilot_dev_secret_change_in_production";
  const expiresIn = process.env.JWT_EXPIRES_IN || "7d";
  return jwt.sign({ userId: user.id, email: user.email }, secret, { expiresIn });
}

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const { name, email, password, college, targetGoal, targetRole, targetDate } = req.body;

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ error: "Name, email, and password are required." });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const [existing] = await pool.execute("SELECT id FROM users WHERE email = ?", [normalizedEmail]);
    if (existing.length > 0) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const trimmedName = name.trim();
    const initials = computeInitials(trimmedName);

    const [result] = await pool.execute(
      `INSERT INTO users (name, email, password_hash, college, target_goal, target_role, target_date, initials)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        trimmedName,
        normalizedEmail,
        passwordHash,
        college?.trim() || "Computer Science Student",
        targetGoal?.trim() || "Frontend Developer",
        targetRole?.trim() || "Frontend Engineer",
        targetDate || null,
        initials,
      ],
    );

    const [rows] = await pool.execute("SELECT * FROM users WHERE id = ?", [result.insertId]);
    const user = formatUser(rows[0]);
    await recordUserActivity(user.id, `Created SkillPilot account as ${user.name}`, "task");

    return res.status(201).json({ token: signToken(user), user });
  }),
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const [rows] = await pool.execute("SELECT * FROM users WHERE email = ?", [normalizedEmail]);
    if (rows.length === 0) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const userRow = rows[0];
    const isValid = await bcrypt.compare(password, userRow.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const user = formatUser(userRow);
    await recordUserActivity(user.id, `Logged in as ${user.name}`, "task");

    return res.json({ token: signToken(user), user });
  }),
);

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const [rows] = await pool.execute("SELECT * FROM users WHERE id = ?", [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "User not found." });
    }
    return res.json({ user: formatUser(rows[0]) });
  }),
);

router.put(
  "/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { name, college, targetGoal, targetRole, targetDate } = req.body;
    const [rows] = await pool.execute("SELECT * FROM users WHERE id = ?", [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "User not found." });
    }

    const current = rows[0];
    const nextName = name?.trim() || current.name;
    const initials = computeInitials(nextName);

    await pool.execute(
      `UPDATE users
       SET name = ?, college = ?, target_goal = ?, target_role = ?, target_date = ?, initials = ?
       WHERE id = ?`,
      [
        nextName,
        college?.trim() || current.college,
        targetGoal?.trim() || current.target_goal,
        targetRole?.trim() || current.target_role,
        targetDate !== undefined ? targetDate || null : current.target_date,
        initials,
        req.user.id,
      ],
    );

    const [updatedRows] = await pool.execute("SELECT * FROM users WHERE id = ?", [req.user.id]);
    await recordUserActivity(req.user.id, `Updated career profile (${targetGoal || current.target_goal})`, "goal");
    return res.json({ user: formatUser(updatedRows[0]) });
  }),
);

export default router;
