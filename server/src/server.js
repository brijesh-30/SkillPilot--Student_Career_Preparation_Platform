import { validateRequiredEnv } from "./config/env.js";
import app from "./app.js";

try {
  validateRequiredEnv();
} catch (error) {
  console.error(`[Startup Error] ${error.message}`);
  process.exit(1);
}

const PORT = Number(process.env.PORT) || 5000;

app.listen(PORT, () => {
  console.log(`SkillPilot API server listening on http://localhost:${PORT}`);
});
