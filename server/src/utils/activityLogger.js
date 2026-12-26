import pool from "../config/db.js";

export function toDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function recordUserActivity(userId, message, type = "task") {
  await pool.execute(
    "INSERT INTO recent_activities (user_id, message, type) VALUES (?, ?, ?)",
    [userId, message.slice(0, 255), type],
  );
}

export async function recordLearningDay(userId) {
  const today = toDateKey();
  await pool.execute(
    "INSERT IGNORE INTO learning_activity_dates (user_id, activity_date) VALUES (?, ?)",
    [userId, today],
  );
}

export async function getUserStreak(userId) {
  const [rows] = await pool.execute(
    "SELECT activity_date FROM learning_activity_dates WHERE user_id = ? ORDER BY activity_date DESC",
    [userId],
  );

  if (rows.length === 0) {
    return { currentStreak: 0, activeToday: false, lastActivityDate: "", activityDates: [] };
  }

  const activityDates = rows.map((row) => String(row.activity_date).slice(0, 10)).sort();
  const dates = new Set(activityDates);
  const today = toDateKey();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = toDateKey(yesterdayDate);
  const lastActivity = String(rows[0].activity_date).slice(0, 10);

  if (lastActivity !== today && lastActivity !== yesterday) {
    return {
      currentStreak: 0,
      activeToday: false,
      lastActivityDate: lastActivity,
      activityDates,
    };
  }

  let currentStreak = 0;
  let cursor = lastActivity;

  while (dates.has(cursor)) {
    currentStreak += 1;
    const prev = new Date(`${cursor}T12:00:00`);
    prev.setDate(prev.getDate() - 1);
    cursor = toDateKey(prev);
  }

  return {
    currentStreak,
    activeToday: lastActivity === today,
    lastActivityDate: lastActivity,
    activityDates,
  };
}
