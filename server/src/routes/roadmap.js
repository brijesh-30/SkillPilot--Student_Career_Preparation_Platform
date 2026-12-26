import express from "express";
import pool from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { recordLearningDay, recordUserActivity } from "../utils/activityLogger.js";

const router = express.Router();
router.use(requireAuth);

async function fetchUserRoadmap(userId) {
  const [stages] = await pool.execute(
    "SELECT id, title, subtitle, description, duration, sort_order FROM roadmap_stages WHERE user_id = ? ORDER BY sort_order ASC, id ASC",
    [userId],
  );
  const [skills] = await pool.execute(
    "SELECT id, stage_id, name, completed, sort_order FROM roadmap_skills WHERE user_id = ? ORDER BY sort_order ASC, id ASC",
    [userId],
  );

  const skillsByStage = new Map();
  for (const skill of skills) {
    if (!skillsByStage.has(skill.stage_id)) {
      skillsByStage.set(skill.stage_id, []);
    }
    skillsByStage.get(skill.stage_id).push({
      id: skill.id,
      name: skill.name,
      completed: Boolean(skill.completed),
    });
  }

  const enrichedStages = stages.map((stage) => ({
    id: stage.id,
    title: stage.title,
    subtitle: stage.subtitle,
    description: stage.description,
    duration: stage.duration,
    skills: skillsByStage.get(stage.id) || [],
  }));

  const allSkills = enrichedStages.flatMap((s) => s.skills);
  const completedCount = allSkills.filter((s) => s.completed).length;
  const percentage = allSkills.length
    ? Math.round((completedCount / allSkills.length) * 100)
    : 0;

  return {
    stages: enrichedStages,
    progress: {
      total: allSkills.length,
      completed: completedCount,
      remaining: allSkills.length - completedCount,
      percentage,
    },
  };
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const roadmap = await fetchUserRoadmap(req.user.id);
    return res.json(roadmap);
  }),
);

// Replaces current roadmap with a curated track's stages & skills inside a DB transaction
router.post(
  "/load-track",
  asyncHandler(async (req, res) => {
    const { trackName, stages } = req.body;
    if (!Array.isArray(stages)) {
      return res.status(400).json({ error: "stages array is required." });
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute("DELETE FROM roadmap_stages WHERE user_id = ?", [req.user.id]);

      for (let i = 0; i < stages.length; i += 1) {
        const stage = stages[i];
        const [stageResult] = await connection.execute(
          `INSERT INTO roadmap_stages (user_id, title, subtitle, description, duration, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            req.user.id,
            stage.title || `Stage ${i + 1}`,
            stage.subtitle || "",
            stage.description || "",
            stage.duration || "2-3 weeks",
            i,
          ],
        );

        const stageId = stageResult.insertId;
        const stageSkills = Array.isArray(stage.skills) ? stage.skills : [];
        for (let j = 0; j < stageSkills.length; j += 1) {
          const skill = stageSkills[j];
          await connection.execute(
            `INSERT INTO roadmap_skills (stage_id, user_id, name, completed, sort_order)
             VALUES (?, ?, ?, ?, ?)`,
            [stageId, req.user.id, skill.name, Boolean(skill.completed), j],
          );
        }
      }

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    await recordUserActivity(
      req.user.id,
      `Loaded ${trackName || "career"} roadmap template`,
      "goal",
    );
    const roadmap = await fetchUserRoadmap(req.user.id);
    return res.status(201).json(roadmap);
  }),
);

router.post(
  "/stages",
  asyncHandler(async (req, res) => {
    const { title, subtitle, description, duration } = req.body;
    if (!title?.trim()) {
      return res.status(400).json({ error: "Stage title is required." });
    }

    const [[{ maxOrder }]] = await pool.execute(
      "SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM roadmap_stages WHERE user_id = ?",
      [req.user.id],
    );

    const [result] = await pool.execute(
      `INSERT INTO roadmap_stages (user_id, title, subtitle, description, duration, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        title.trim(),
        subtitle?.trim() || "",
        description?.trim() || "",
        duration?.trim() || "2-3 weeks",
        maxOrder + 1,
      ],
    );

    await recordUserActivity(req.user.id, `Added roadmap stage: ${title.trim()}`, "roadmap");
    return res.status(201).json({ id: result.insertId, title: title.trim() });
  }),
);

router.patch(
  "/stages/:stageId",
  asyncHandler(async (req, res) => {
    const { stageId } = req.params;
    const { title, subtitle, description, duration } = req.body;

    const [rows] = await pool.execute(
      "SELECT * FROM roadmap_stages WHERE id = ? AND user_id = ?",
      [stageId, req.user.id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Roadmap stage not found." });
    }

    const current = rows[0];
    const nextTitle = title !== undefined ? title.trim() : current.title;
    if (!nextTitle) {
      return res.status(400).json({ error: "Stage title cannot be empty." });
    }

    await pool.execute(
      "UPDATE roadmap_stages SET title = ?, subtitle = ?, description = ?, duration = ? WHERE id = ? AND user_id = ?",
      [
        nextTitle,
        subtitle !== undefined ? subtitle.trim() : current.subtitle,
        description !== undefined ? description.trim() : current.description,
        duration !== undefined ? duration.trim() : current.duration,
        stageId,
        req.user.id,
      ],
    );

    return res.json({
      id: Number(stageId),
      title: nextTitle,
      subtitle: subtitle !== undefined ? subtitle.trim() : current.subtitle,
      description: description !== undefined ? description.trim() : current.description,
      duration: duration !== undefined ? duration.trim() : current.duration,
    });
  }),
);

router.post(
  "/stages/:stageId/skills",
  asyncHandler(async (req, res) => {
    const { stageId } = req.params;
    const { name } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ error: "Skill name is required." });
    }

    const [stages] = await pool.execute(
      "SELECT id FROM roadmap_stages WHERE id = ? AND user_id = ?",
      [stageId, req.user.id],
    );
    if (stages.length === 0) {
      return res.status(404).json({ error: "Roadmap stage not found." });
    }

    const [[{ maxOrder }]] = await pool.execute(
      "SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM roadmap_skills WHERE stage_id = ?",
      [stageId],
    );

    const [result] = await pool.execute(
      "INSERT INTO roadmap_skills (stage_id, user_id, name, completed, sort_order) VALUES (?, ?, ?, FALSE, ?)",
      [stageId, req.user.id, name.trim(), maxOrder + 1],
    );

    await recordUserActivity(req.user.id, `Added skill to roadmap: ${name.trim()}`, "skill");
    return res.status(201).json({ id: result.insertId, name: name.trim(), completed: false });
  }),
);

router.patch(
  "/skills/:skillId",
  asyncHandler(async (req, res) => {
    const { skillId } = req.params;
    const { name, completed } = req.body;

    const [rows] = await pool.execute(
      "SELECT * FROM roadmap_skills WHERE id = ? AND user_id = ?",
      [skillId, req.user.id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Skill not found." });
    }

    const current = rows[0];
    const nextName = name !== undefined ? name.trim() : current.name;
    const nextCompleted = completed !== undefined ? Boolean(completed) : Boolean(current.completed);

    await pool.execute(
      "UPDATE roadmap_skills SET name = ?, completed = ? WHERE id = ? AND user_id = ?",
      [nextName, nextCompleted, skillId, req.user.id],
    );

    if (nextCompleted && !current.completed) {
      await recordLearningDay(req.user.id);
      await recordUserActivity(req.user.id, `Completed roadmap skill: ${nextName}`, "skill");
    }

    return res.json({ id: Number(skillId), name: nextName, completed: nextCompleted });
  }),
);

router.delete(
  "/stages/:stageId",
  asyncHandler(async (req, res) => {
    const [result] = await pool.execute(
      "DELETE FROM roadmap_stages WHERE id = ? AND user_id = ?",
      [req.params.stageId, req.user.id],
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Roadmap stage not found." });
    }
    return res.status(204).send();
  }),
);

router.delete(
  "/skills/:skillId",
  asyncHandler(async (req, res) => {
    const [result] = await pool.execute(
      "DELETE FROM roadmap_skills WHERE id = ? AND user_id = ?",
      [req.params.skillId, req.user.id],
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Skill not found." });
    }
    return res.status(204).send();
  }),
);

export default router;
