import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mysql from "mysql2/promise";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function initDatabase() {
  const schemaPath = path.resolve(__dirname, "../../schema.sql");
  const sql = await fs.readFile(schemaPath, "utf8");

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    multipleStatements: true,
    allowPublicKeyRetrieval: true,
  });

  try {
    await connection.query(sql);
    console.log("MySQL database and tables initialized successfully.");
  } finally {
    await connection.end();
  }
}

initDatabase().catch((error) => {
  console.error("Failed to initialize MySQL database:", error.message);
  process.exit(1);
});
