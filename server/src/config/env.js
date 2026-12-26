import dotenv from "dotenv";

dotenv.config();

/**
 * Returns the configured JWT signing secret or throws if missing.
 * Fails fast rather than falling back to a predictable public secret.
 */
export function getJwtSecret() {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error(
      "JWT_SECRET environment variable is required. Set a strong random value in server/.env.",
    );
  }
  return secret;
}

export function validateRequiredEnv() {
  getJwtSecret();
}
