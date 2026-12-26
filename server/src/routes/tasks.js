import express from "express";
import pool from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import {
  getUserStreak,
  recordLearningDay,
  recordUserActivity,
} from "../utils/activityLogger.js";

const router = express.Router();
router.use(requireAuth);

const ALLOWED_DUE = new Set(["Today", "Tomorrow"]);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const [tasks] = await pool.execute(
      "SELECT id, title, category, duration, due_label AS due, completed, created_at FROM daily_tasks WHERE user_id = ? ORDER BY id DESC",
      [req.user.id],
    );
    const streak = await getUserStreak(req.user.id);

    return res.json({
      tasks: tasks.map((t) => ({ ...t, completed: Boolean(t.completed) })),
      streak,
    });
  }),
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const { title, category, duration, due } = req.body;
    if (!title?.trim()) {
      return res.status(400).json({ error: "Task title is required." });
    }

    const dueLabel = ALLOWED_DUE.has(due) ? due : "Today";
    const parsedDuration = Math.max(5, Number(duration) || 30);

    const [result] = await pool.execute(
      "INSERT INTO daily_tasks (user_id, title, category, duration, due_label, completed) VALUES (?, ?, ?, ?, ?, FALSE)",
      [req.user.id, title.trim(), category?.trim() || "Learning", parsedDuration, dueLabel],
    );

    await recordUserActivity(req.user.id, `Added daily task: ${title.trim()}`, "task");

    return res.status(201).json({
      id: result.insertId,
      title: title.trim(),
      category: category?.trim() || "Learning",
      duration: parsedDuration,
      due: dueLabel,
      completed: false,
    });
  }),
);

router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { title, category, duration, due, completed } = req.body;

    const [rows] = await pool.execute(
      "SELECT * FROM daily_tasks WHERE id = ? AND user_id = ?",
      [id, req.user.id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Task not found." });
    }

    const current = rows[0];
    const nextTitle = title !== undefined ? title.trim() : current.title;
    const nextCategory = category !== undefined ? category.trim() : current.category;
    const nextDuration = duration !== undefined ? Math.max(5, Number(duration) || 30) : current.duration;
    const nextDue = due !== undefined && ALLOWED_DUE.has(due) ? due : current.due_label;
    const nextCompleted = completed !== undefined ? Boolean(completed) : Boolean(current.completed);

    await pool.execute(
      "UPDATE daily_tasks SET title = ?, category = ?, duration = ?, due_label = ?, completed = ? WHERE id = ? AND user_id = ?",
      [nextTitle, nextCategory, nextDuration, nextDue, nextCompleted, id, req.user.id],
    );

    if (nextCompleted && !current.completed) {
      await recordLearningDay(req.user.id);
      await recordUserActivity(req.user.id, `Completed task: ${nextTitle}`, "task");
    }

    const streak = await getUserStreak(req.user.id);
    return res.json({
      task: {
        id: Number(id),
        title: nextTitle,
        category: nextCategory,
        duration: nextDuration,
        due: nextDue,
        completed: nextCompleted,
      },
      streak,
    });
  }),
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const [result] = await pool.execute(
      "DELETE FROM daily_tasks WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id],
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Task not found." });
    }
    return res.status(204).send();
  }),
);

export default router;
