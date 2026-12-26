import jwt from "jsonwebtoken";
import { getJwtSecret } from "../config/env.js";

/**
 * Verifies the Bearer JWT from the Authorization header and attaches req.user.
 */
export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid authorization token." });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: "Authorization token is empty." });
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());
    req.user = { id: payload.userId, email: payload.email };
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
}
