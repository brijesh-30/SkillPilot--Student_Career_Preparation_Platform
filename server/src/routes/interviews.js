import express from "express";
import pool from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { recordLearningDay, recordUserActivity } from "../utils/activityLogger.js";

const router = express.Router();
router.use(requireAuth);

const VALID_RATINGS = new Set(["mastered", "review"]);

router.get(
  "/progress",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(
      "SELECT question_id, rating, completed FROM interview_progress WHERE user_id = ?",
      [req.user.id],
    );

    const progress = {};
    for (const row of rows) {
      progress[row.question_id] = {
        rating: row.rating,
        completed: Boolean(row.completed),
      };
    }

    return res.json({ progress });
  }),
);

router.put(
  "/progress/:questionId",
  asyncHandler(async (req, res) => {
    const { questionId } = req.params;
    const { rating } = req.body;
    if (!VALID_RATINGS.has(rating)) {
      return res.status(400).json({ error: "rating must be 'mastered' or 'review'." });
    }

    await pool.execute(
      `INSERT INTO interview_progress (user_id, question_id, rating, completed)
       VALUES (?, ?, ?, TRUE)
       ON DUPLICATE KEY UPDATE rating = VALUES(rating), completed = TRUE`,
      [req.user.id, questionId, rating],
    );

    await recordLearningDay(req.user.id);
    await recordUserActivity(req.user.id, `Marked question ${questionId} as ${rating}`, "interview");

    return res.json({ questionId, rating, completed: true });
  }),
);

router.delete(
  "/progress",
  asyncHandler(async (req, res) => {
    await pool.execute("DELETE FROM interview_progress WHERE user_id = ?", [req.user.id]);
    return res.status(204).send();
  }),
);

export default router;
