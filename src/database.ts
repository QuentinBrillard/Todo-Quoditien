import type { SQLiteDatabase } from 'expo-sqlite';

export type Task = {
  id: number;
  title: string;
  day: string;
  done: boolean;
  created_at: string;
  completed_at: string | null;
};

export async function migrateDbIfNeeded(db: SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      day TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      completed_at TEXT
    );
    CREATE INDEX IF NOT EXISTS tasks_day_idx ON tasks(day);
  `);
}

export async function getTasksForToday(db: SQLiteDatabase, day: string): Promise<Task[]> {
  const rows = await db.getAllAsync<any>(
    'SELECT id, title, day, done, created_at, completed_at FROM tasks WHERE day = ? ORDER BY done ASC, id ASC',
    day
  );
  return rows.map(row => ({ ...row, done: row.done === 1 }));
}

export async function rolloverOpenTasks(db: SQLiteDatabase, today: string) {
  await db.runAsync('UPDATE tasks SET day = ? WHERE done = 0 AND day < ?', today, today);
}

export async function addTask(db: SQLiteDatabase, title: string, day: string) {
  await db.runAsync(
    'INSERT INTO tasks (title, day, done, created_at) VALUES (?, ?, 0, ?)',
    title, day, new Date().toISOString()
  );
}

export async function setTaskDone(db: SQLiteDatabase, id: number, done: boolean) {
  await db.runAsync(
    'UPDATE tasks SET done = ?, completed_at = ? WHERE id = ?',
    done ? 1 : 0, done ? new Date().toISOString() : null, id
  );
}

export async function deleteTask(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM tasks WHERE id = ?', id);
}
