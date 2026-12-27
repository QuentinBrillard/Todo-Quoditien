import type { SQLiteDatabase } from 'expo-sqlite';

export type SchoolZone = 'A' | 'B' | 'C';
export type NotificationPreferences = {
  taskReminders: boolean;
  eventReminders: boolean;
  unfinishedTaskReminders: boolean;
};

export const DEFAULT_NOTIFICATIONS: NotificationPreferences = {
  taskReminders: true,
  eventReminders: false,
  unfinishedTaskReminders: false,
};

export async function getSetting(db: SQLiteDatabase, key: string, fallback: string) {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', key);
  return row?.value ?? fallback;
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string) {
  await db.runAsync('INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value);
}

export async function getSchoolZone(db: SQLiteDatabase): Promise<SchoolZone> {
  const value = await getSetting(db, 'school_zone', 'C');
  return value === 'A' || value === 'B' || value === 'C' ? value : 'C';
}

export async function getNotificationPreferences(db: SQLiteDatabase): Promise<NotificationPreferences> {
  const raw = await getSetting(db, 'notification_preferences', JSON.stringify(DEFAULT_NOTIFICATIONS));
  try { return { ...DEFAULT_NOTIFICATIONS, ...JSON.parse(raw), eventReminders: false }; }
  catch { return DEFAULT_NOTIFICATIONS; }
}

export async function saveNotificationPreferences(db: SQLiteDatabase, value: NotificationPreferences) {
  await setSetting(db, 'notification_preferences', JSON.stringify({ ...value, eventReminders: false }));
}
