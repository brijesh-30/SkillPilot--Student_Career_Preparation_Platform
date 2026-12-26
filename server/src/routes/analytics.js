import express from "express";
import pool from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { getUserStreak } from "../utils/activityLogger.js";

const router = express.Router();
router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const userId = req.user.id;

    const [[roadmapTotals]] = await pool.execute(
      `SELECT COUNT(*) AS totalSkills,
              COALESCE(SUM(completed), 0) AS completedSkills
       FROM roadmap_skills
       WHERE user_id = ?`,
      [userId],
    );

    const [taskStats] = await pool.execute(
      `SELECT due_label AS due,
              COUNT(*) AS total,
              COALESCE(SUM(completed), 0) AS completed
       FROM daily_tasks
       WHERE user_id = ?
       GROUP BY due_label`,
      [userId],
    );

    const [appStats] = await pool.execute(
      `SELECT status, COUNT(*) AS count
       FROM applications
       WHERE user_id = ?
       GROUP BY status`,
      [userId],
    );

    const [interviewStats] = await pool.execute(
      `SELECT rating, COUNT(*) AS count
       FROM interview_progress
       WHERE user_id = ?
       GROUP BY rating`,
      [userId],
    );

    const [activities] = await pool.execute(
      `SELECT id, message, type, created_at AS timestamp
       FROM recent_activities
       WHERE user_id = ?
       ORDER BY id DESC
       LIMIT 10`,
      [userId],
    );

    const streak = await getUserStreak(userId);
    const totalSkills = Number(roadmapTotals.totalSkills) || 0;
    const completedSkills = Number(roadmapTotals.completedSkills) || 0;

    return res.json({
      roadmap: {
        totalSkills,
        completedSkills,
        percentage: totalSkills ? Math.round((completedSkills / totalSkills) * 100) : 0,
      },
      tasks: taskStats,
      applications: appStats,
      interviews: interviewStats,
      streak,
      recentActivities: activities,
    });
  }),
);

export default router;
