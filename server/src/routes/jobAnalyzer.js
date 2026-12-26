import express from "express";
import pool from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { recordUserActivity } from "../utils/activityLogger.js";

const router = express.Router();
router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(
      "SELECT id, company, role, match_score AS matchScore, matched_skills AS matchedSkills, missing_skills AS missingSkills, created_at AS createdAt FROM job_analyses WHERE user_id = ? ORDER BY id DESC LIMIT 20",
      [req.user.id],
    );

    return res.json({
      analyses: rows.map((row) => ({
        ...row,
        matchedSkills:
          typeof row.matchedSkills === "string" ? JSON.parse(row.matchedSkills) : row.matchedSkills,
        missingSkills:
          typeof row.missingSkills === "string" ? JSON.parse(row.missingSkills) : row.missingSkills,
      })),
    });
  }),
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const { company, role, matchScore, matchedSkills, missingSkills } = req.body;
    if (!Array.isArray(matchedSkills) || !Array.isArray(missingSkills)) {
      return res.status(400).json({ error: "matchedSkills and missingSkills arrays are required." });
    }

    const [result] = await pool.execute(
      `INSERT INTO job_analyses (user_id, company, role, match_score, matched_skills, missing_skills)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        company?.trim() || "",
        role?.trim() || "",
        matchScore !== null && matchScore !== undefined ? Number(matchScore) : null,
        JSON.stringify(matchedSkills),
        JSON.stringify(missingSkills),
      ],
    );

    await recordUserActivity(
      req.user.id,
      `Analyzed JD for ${role?.trim() || "target role"} (${matchScore ?? 0}% match)`,
      "job",
    );

    return res.status(201).json({ id: result.insertId });
  }),
);

export default router;
