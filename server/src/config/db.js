import dotenv from "dotenv";
import mysql from "mysql2/promise";

dotenv.config();

/**
 * Shared MySQL connection pool using mysql2/promise.
 * Connection pooling reuses open sockets across requests for better throughput.
 */
const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "skillpilot_db",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,
  allowPublicKeyRetrieval: true,
});

export async function testDatabaseConnection() {
  const connection = await pool.getConnection();
  try {
    await connection.ping();
  } finally {
    connection.release();
  }
}

export default pool;
