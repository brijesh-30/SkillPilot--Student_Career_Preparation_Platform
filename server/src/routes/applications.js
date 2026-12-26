import express from "express";
import pool from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { recordUserActivity } from "../utils/activityLogger.js";

const router = express.Router();
router.use(requireAuth);

const VALID_STATUSES = new Set([
  "Applied",
  "Under Review",
  "Interview",
  "Offer Received",
  "Rejected",
]);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(
      "SELECT id, company, role, location, applied_date AS date, status, notes, created_at FROM applications WHERE user_id = ? ORDER BY id DESC",
      [req.user.id],
    );
    return res.json({ applications: rows });
  }),
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const { company, role, location, date, status, notes } = req.body;
    if (!company?.trim() || !role?.trim()) {
      return res.status(400).json({ error: "Company and role are required." });
    }

    const appStatus = VALID_STATUSES.has(status) ? status : "Applied";
    const appliedDate = date || new Date().toISOString().slice(0, 10);

    const [result] = await pool.execute(
      `INSERT INTO applications (user_id, company, role, location, applied_date, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        company.trim(),
        role.trim(),
        location?.trim() || "Remote / On-site",
        appliedDate,
        appStatus,
        notes?.trim() || null,
      ],
    );

    await recordUserActivity(
      req.user.id,
      `Added application: ${role.trim()} at ${company.trim()}`,
      "application",
    );

    return res.status(201).json({
      id: result.insertId,
      company: company.trim(),
      role: role.trim(),
      location: location?.trim() || "Remote / On-site",
      date: appliedDate,
      status: appStatus,
      notes: notes?.trim() || null,
    });
  }),
);

router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { status, notes } = req.body;

    const [rows] = await pool.execute(
      "SELECT * FROM applications WHERE id = ? AND user_id = ?",
      [id, req.user.id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Application not found." });
    }

    const current = rows[0];
    if (status !== undefined && !VALID_STATUSES.has(status)) {
      return res.status(400).json({ error: "Invalid application status." });
    }

    const nextStatus = status !== undefined ? status : current.status;
    const nextNotes = notes !== undefined ? notes : current.notes;

    await pool.execute(
      "UPDATE applications SET status = ?, notes = ? WHERE id = ? AND user_id = ?",
      [nextStatus, nextNotes, id, req.user.id],
    );

    if (status && status !== current.status) {
      await recordUserActivity(
        req.user.id,
        `Updated ${current.company} (${current.role}) status to ${nextStatus}`,
        "application",
      );
    }

    return res.json({
      id: Number(id),
      company: current.company,
      role: current.role,
      location: current.location,
      date: current.applied_date,
      status: nextStatus,
      notes: nextNotes,
    });
  }),
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const [result] = await pool.execute(
      "DELETE FROM applications WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id],
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Application not found." });
    }
    return res.status(204).send();
  }),
);

export default router;
