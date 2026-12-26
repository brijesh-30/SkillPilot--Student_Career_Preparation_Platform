import jwt from "jsonwebtoken";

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
    const secret = process.env.JWT_SECRET || "skillpilot_dev_secret_change_in_production";
    const payload = jwt.verify(token, secret);
    req.user = { id: payload.userId, email: payload.email };
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
}
