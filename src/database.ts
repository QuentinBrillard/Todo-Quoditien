import type { SQLiteDatabase } from 'expo-sqlite';

export type Task = {
  id: number;
  title: string;
  day: string;
  done: boolean;
  created_at: string;
  completed_at: string | null;
  event_id: number | null;
  list_id: number | null;
  table_id?: number | null;
  account_id?: number | null;
  event_lead_days?: number;
  event_title?: string | null;
  event_date?: string | null;
  is_priority?: boolean;
  auto_priority?: boolean;
};

export type TaskReminder = { id: number; task_id: number; datetime: string; notification_id: string | null };

export type CalendarEvent = {
  id: number;
  title: string;
  date: string;
  source: 'french' | 'personal' | 'school';
  category: 'holiday' | 'traditional' | 'personal' | 'school';
  start_time: string | null;
  end_time: string | null;
  end_date: string | null;
  recurrence_frequency: 'none' | 'weekly' | 'monthly' | 'yearly' | null;
  recurrence_group_id: string | null;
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
    CREATE TABLE IF NOT EXISTS recurring_event_task_templates (id INTEGER PRIMARY KEY AUTOINCREMENT, group_id TEXT NOT NULL, title TEXT NOT NULL, created_at TEXT NOT NULL, lead_days INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS event_type_templates (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL COLLATE NOCASE UNIQUE, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS event_type_template_tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, template_id INTEGER NOT NULL, title TEXT NOT NULL, created_at TEXT NOT NULL, FOREIGN KEY(template_id) REFERENCES event_type_templates(id) ON DELETE CASCADE);

    CREATE INDEX IF NOT EXISTS recurring_event_task_templates_group_idx ON recurring_event_task_templates(group_id);
    CREATE TABLE IF NOT EXISTS task_lists (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL COLLATE NOCASE UNIQUE, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS task_list_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      list_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0,
      checked_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY(list_id) REFERENCES task_lists(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS task_list_items_list_idx ON task_list_items(list_id, done, id);
    CREATE TABLE IF NOT EXISTS space_tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL COLLATE NOCASE UNIQUE,
      row_count INTEGER NOT NULL DEFAULT 4,
      column_count INTEGER NOT NULL DEFAULT 3,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS space_table_cells (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_id INTEGER NOT NULL,
      row_index INTEGER NOT NULL,
      column_index INTEGER NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      UNIQUE(table_id, row_index, column_index),
      FOREIGN KEY(table_id) REFERENCES space_tables(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS couple_accounts (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL COLLATE NOCASE UNIQUE, salary_a REAL NOT NULL DEFAULT 0, salary_b REAL NOT NULL DEFAULT 0, person_a TEXT NOT NULL DEFAULT 'Personne A', person_b TEXT NOT NULL DEFAULT 'Personne B', created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS couple_expenses (id INTEGER PRIMARY KEY AUTOINCREMENT, account_id INTEGER NOT NULL, month TEXT NOT NULL, title TEXT NOT NULL, amount REAL NOT NULL, source TEXT NOT NULL CHECK(source IN ('shared','personal_a','personal_b')), created_at TEXT NOT NULL, FOREIGN KEY(account_id) REFERENCES couple_accounts(id) ON DELETE CASCADE);
    CREATE INDEX IF NOT EXISTS couple_expenses_account_month_idx ON couple_expenses(account_id, month);
    CREATE TABLE IF NOT EXISTS task_reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      datetime TEXT NOT NULL,
      notification_id TEXT,
      FOREIGN KEY(task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS task_reminders_task_idx ON task_reminders(task_id);
    CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS daily_cycles (day TEXT PRIMARY KEY NOT NULL, greeted INTEGER NOT NULL DEFAULT 0, locked INTEGER NOT NULL DEFAULT 0, rollover_count INTEGER NOT NULL DEFAULT 0, locked_at TEXT);
    CREATE TABLE IF NOT EXISTS calendar_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      date TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'personal',
      category TEXT NOT NULL DEFAULT 'personal',
      event_key TEXT,
      start_time TEXT,
      end_time TEXT,
      end_date TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS calendar_events_date_idx ON calendar_events(date);
    CREATE UNIQUE INDEX IF NOT EXISTS calendar_events_event_key_idx ON calendar_events(event_key) WHERE event_key IS NOT NULL;
  `);

  const recurringTemplateColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(recurring_event_task_templates)');
  if (!recurringTemplateColumns.some(column => column.name === 'lead_days')) await db.execAsync('ALTER TABLE recurring_event_task_templates ADD COLUMN lead_days INTEGER NOT NULL DEFAULT 0');

  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(tasks)');
  if (!columns.some(column => column.name === 'event_id')) {
    await db.execAsync('ALTER TABLE tasks ADD COLUMN event_id INTEGER');
  }
  const taskRecurrenceColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(tasks)');
  if (!taskRecurrenceColumns.some(column => column.name === 'recurrence_template_id')) await db.execAsync('ALTER TABLE tasks ADD COLUMN recurrence_template_id INTEGER');
  await db.execAsync('CREATE INDEX IF NOT EXISTS tasks_event_idx ON tasks(event_id)');
  const eventTaskColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(tasks)');
  if (!eventTaskColumns.some(column => column.name === 'event_lead_days')) await db.execAsync('ALTER TABLE tasks ADD COLUMN event_lead_days INTEGER NOT NULL DEFAULT 0');
  const taskColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(tasks)');
  if (!taskColumns.some(column => column.name === 'list_id')) await db.execAsync('ALTER TABLE tasks ADD COLUMN list_id INTEGER REFERENCES task_lists(id) ON DELETE SET NULL');
  const taskSpaceColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(tasks)');
  if (!taskSpaceColumns.some(column => column.name === 'table_id')) await db.execAsync('ALTER TABLE tasks ADD COLUMN table_id INTEGER REFERENCES space_tables(id) ON DELETE SET NULL');
  await db.execAsync('CREATE INDEX IF NOT EXISTS tasks_list_idx ON tasks(list_id)');
  await db.execAsync('CREATE INDEX IF NOT EXISTS tasks_table_idx ON tasks(table_id)');
  const taskPriorityColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(tasks)');
  if (!taskPriorityColumns.some(column => column.name === 'is_priority')) await db.execAsync('ALTER TABLE tasks ADD COLUMN is_priority INTEGER NOT NULL DEFAULT 0');
  await db.execAsync('CREATE INDEX IF NOT EXISTS tasks_priority_idx ON tasks(is_priority, done, day)');
  const taskDeferredColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(tasks)');
  if (!taskDeferredColumns.some(column => column.name === 'deferred_on')) await db.execAsync('ALTER TABLE tasks ADD COLUMN deferred_on TEXT');
  await db.execAsync('CREATE INDEX IF NOT EXISTS tasks_deferred_idx ON tasks(day, deferred_on, done)');
  const taskAccountColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(tasks)');
  if (!taskAccountColumns.some(column => column.name === 'account_id')) await db.execAsync('ALTER TABLE tasks ADD COLUMN account_id INTEGER REFERENCES couple_accounts(id) ON DELETE SET NULL');
  await db.execAsync('CREATE INDEX IF NOT EXISTS tasks_account_idx ON tasks(account_id)');
  const eventColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(calendar_events)');
  if (!eventColumns.some(column => column.name === 'end_date')) await db.execAsync('ALTER TABLE calendar_events ADD COLUMN end_date TEXT');
  const eventColumnsAfterRange = await db.getAllAsync<{ name: string }>('PRAGMA table_info(calendar_events)');
  if (!eventColumnsAfterRange.some(column => column.name === 'recurrence_frequency')) await db.execAsync("ALTER TABLE calendar_events ADD COLUMN recurrence_frequency TEXT NOT NULL DEFAULT 'none'");
  if (!eventColumnsAfterRange.some(column => column.name === 'recurrence_group_id')) await db.execAsync('ALTER TABLE calendar_events ADD COLUMN recurrence_group_id TEXT');
  const year = new Date().getFullYear();
  for (let y = year - 1; y <= year + 5; y += 1) await ensureFrenchEventsForYear(db, y);
}

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function nthWeekday(year: number, month: number, weekday: number, nth: number) {
  const first = new Date(year, month, 1);
  return addDays(first, (weekday - first.getDay() + 7) % 7 + (nth - 1) * 7);
}

function lastSundayOfMay(year: number) {
  const last = new Date(year, 5, 0);
  return addDays(last, -last.getDay());
}

function frenchEvents(year: number) {
  const easter = easterSunday(year);
  const mothersDay = lastSundayOfMay(year);
  if (mothersDay.getTime() === addDays(easter, 49).getTime()) {
    mothersDay.setDate(mothersDay.getDate() + 7);
  }
  const fixed: Array<[string, number, number, 'holiday' | 'traditional']> = [
    ['Jour de l’An', 0, 1, 'holiday'],
    ['Épiphanie', 0, 6, 'traditional'],
    ['Chandeleur', 1, 2, 'traditional'],
    ['Saint-Valentin', 1, 14, 'traditional'],
    ['Fête des grands-mères', 2, 0, 'traditional'],
    ['Fête du Travail', 4, 1, 'holiday'],
    ['Victoire de 1945', 4, 8, 'holiday'],
    ['Fête de la Musique', 5, 21, 'traditional'],
    ['Fête nationale', 6, 14, 'holiday'],
    ['Assomption', 7, 15, 'holiday'],
    ['Halloween', 9, 31, 'traditional'],
    ['Toussaint', 10, 1, 'holiday'],
    ['Armistice de 1918', 10, 11, 'holiday'],
    ['Saint-Nicolas', 11, 6, 'traditional'],
    ['Noël', 11, 25, 'holiday'],
    ['Réveillon du Nouvel An', 11, 31, 'traditional'],
  ];
  const events = fixed
    .filter(([, month, day]) => day !== 0)
    .map(([title, month, day, category]) => ({
      title, date: dateKey(new Date(year, month as number, day as number)), category,
    }));
  events.push(
    { title: 'Fête des grands-mères', date: dateKey(nthWeekday(year, 2, 0, 1)), category: 'traditional' },
    { title: 'Mardi gras', date: dateKey(addDays(easter, -47)), category: 'traditional' },
    { title: 'Pâques', date: dateKey(easter), category: 'traditional' },
    { title: 'Lundi de Pâques', date: dateKey(addDays(easter, 1)), category: 'holiday' },
    { title: 'Ascension', date: dateKey(addDays(easter, 39)), category: 'holiday' },
    { title: 'Dimanche de Pentecôte', date: dateKey(addDays(easter, 49)), category: 'traditional' },
    { title: 'Lundi de Pentecôte', date: dateKey(addDays(easter, 50)), category: 'holiday' },
    { title: 'Fête des mères', date: dateKey(mothersDay), category: 'traditional' },
    { title: 'Fête des pères', date: dateKey(nthWeekday(year, 5, 0, 3)), category: 'traditional' },
    { title: 'Beaujolais nouveau', date: dateKey(nthWeekday(year, 10, 4, 3)), category: 'traditional' },
  );
  return events;
}

export async function ensureFrenchEventsForYear(db: SQLiteDatabase, year: number) {
  for (const event of frenchEvents(year)) {
    await db.runAsync(
      'INSERT OR IGNORE INTO calendar_events (title, date, source, category, event_key, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      event.title, event.date, 'french', event.category, `fr-${year}-${event.title}`, new Date().toISOString()
    );
  }
}

export async function ensureSchoolHolidaysForYear(db: SQLiteDatabase, year: number, zone: 'A' | 'B' | 'C') {
  // Calendrier métropolitain officiel 2026-2027 : dates de début et dernier jour des vacances.
  if (year !== 2026 && year !== 2027) return;
  const winter: Record<'A' | 'B' | 'C', [string, string]> = {
    A: ['2027-02-13', '2027-02-28'], B: ['2027-02-20', '2027-03-07'], C: ['2027-02-06', '2027-02-21'],
  };
  const spring: Record<'A' | 'B' | 'C', [string, string]> = {
    A: ['2027-04-10', '2027-04-25'], B: ['2027-04-17', '2027-05-02'], C: ['2027-04-03', '2027-04-18'],
  };
  const ranges: Array<[string, string, string]> = [
    ['Vacances de la Toussaint', '2026-10-17', '2026-11-01'],
    ['Vacances de Noël', '2026-12-19', '2027-01-03'],
    [`Vacances d’hiver – zone ${zone}`, ...winter[zone]],
    [`Vacances de printemps – zone ${zone}`, ...spring[zone]],
    ['Vacances d’été', '2027-07-03', '2027-08-31'],
  ];
  for (const [title, start, end] of ranges) {
    await db.runAsync(
      'INSERT OR IGNORE INTO calendar_events (title, date, end_date, source, category, event_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      title, start, end, 'school', 'school', `school-${zone}-${start}`, new Date().toISOString()
    );
  }
}

export async function getTasksForToday(db: SQLiteDatabase, day: string): Promise<Task[]> {
  const rows = await db.getAllAsync<any>(
    'SELECT t.id, t.title, t.day, t.done, t.created_at, t.completed_at, t.event_id, t.list_id, t.event_lead_days, t.is_priority, CASE WHEN t.is_priority = 1 OR (t.event_id IS NOT NULL AND e.date = ?) THEN 1 ELSE 0 END AS auto_priority, e.title AS event_title, e.date AS event_date FROM tasks t LEFT JOIN calendar_events e ON e.id = t.event_id WHERE t.day = ? AND (t.deferred_on IS NULL OR t.deferred_on <> ?) ORDER BY CASE WHEN t.is_priority = 1 OR (t.event_id IS NOT NULL AND e.date = ?) THEN 0 ELSE 1 END ASC, CASE WHEN t.event_id IS NOT NULL THEN e.date END ASC, CASE WHEN t.event_id IS NULL THEN t.created_at END ASC, t.id ASC',
    day, day, day, day
  );
  return rows.map(row => ({ ...row, done: row.done === 1, is_priority: row.is_priority === 1, auto_priority: row.auto_priority === 1 }));
}

export async function getDeferredTasksForToday(db: SQLiteDatabase, day: string): Promise<Task[]> {
  const rows = await db.getAllAsync<any>(
    'SELECT t.id, t.title, t.day, t.done, t.created_at, t.completed_at, t.event_id, t.list_id, t.event_lead_days, t.is_priority, CASE WHEN t.is_priority = 1 OR (t.event_id IS NOT NULL AND e.date = ?) THEN 1 ELSE 0 END AS auto_priority, e.title AS event_title, e.date AS event_date FROM tasks t LEFT JOIN calendar_events e ON e.id = t.event_id WHERE t.day = ? AND t.deferred_on = ? ORDER BY t.id ASC',
    day, day, day
  );
  return rows.map(row => ({ ...row, done: row.done === 1, is_priority: row.is_priority === 1, auto_priority: row.auto_priority === 1 }));
}

export async function deferTaskForToday(db: SQLiteDatabase, id: number, day: string) {
  await assertDayEditable(db, day);
  await db.runAsync(
    'UPDATE tasks SET deferred_on = ? WHERE id = ? AND day = ? AND done = 0',
    day, id, day
  );
}

export async function restoreDeferredTaskForToday(db: SQLiteDatabase, id: number, day: string) {
  await assertDayEditable(db, day);
  await db.runAsync(
    'UPDATE tasks SET deferred_on = NULL WHERE id = ? AND day = ? AND deferred_on = ?',
    id, day, day
  );
}

export async function rolloverOpenTasks(db: SQLiteDatabase, today: string) {
  // Reporte les tâches autonomes en retard, y compris celles dont l'événement lié
  // a été supprimé. Les tâches liées à un événement existant respectent leur délai.
  await db.runAsync(`UPDATE tasks SET day = ? WHERE done = 0 AND day < ? AND (event_id IS NULL OR NOT EXISTS (SELECT 1 FROM calendar_events e WHERE e.id = tasks.event_id))`, today, today);
  await db.runAsync(`UPDATE tasks SET day = ? WHERE done = 0 AND event_id IS NOT NULL AND day < ? AND EXISTS (SELECT 1 FROM calendar_events e WHERE e.id = tasks.event_id AND date(e.date, '-' || COALESCE(tasks.event_lead_days, 0) || ' days') <= ?)`, today, today, today);
}

export async function addTask(db: SQLiteDatabase, title: string, day: string) {
  await assertDayEditable(db, day);
  await db.runAsync(
    'INSERT INTO tasks (title, day, done, created_at) VALUES (?, ?, 0, ?)',
    title, day, new Date().toISOString()
  );
}

export async function getEventsForMonth(db: SQLiteDatabase, year: number, month: number): Promise<CalendarEvent[]> {
  const start = dateKey(new Date(year, month, 1));
  const end = dateKey(new Date(year, month + 1, 0));
  return db.getAllAsync<CalendarEvent>(
    "SELECT id, title, date, source, category, start_time, end_time, end_date, recurrence_frequency, recurrence_group_id FROM calendar_events WHERE date <= ? AND COALESCE(end_date, date) >= ? ORDER BY date, CASE source WHEN 'personal' THEN 0 WHEN 'french' THEN 1 WHEN 'school' THEN 2 ELSE 3 END, start_time, title",
    end, start
  );
}

export async function getTasksForEvent(db: SQLiteDatabase, eventId: number): Promise<Task[]> {
  const rows = await db.getAllAsync<any>(
    'SELECT id, title, day, done, created_at, completed_at, event_id, list_id FROM tasks WHERE event_id = ? ORDER BY done ASC, id ASC',
    eventId
  );
  return rows.map(row => ({ ...row, done: row.done === 1 }));
}

function shiftDateKey(value: string, days: number) {
  const date = new Date(value + 'T12:00:00');
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

function nextRecurringDate(value: string, frequency: 'weekly' | 'monthly' | 'yearly') {
  const date = new Date(value + 'T12:00:00');
  const day = date.getDate();
  if (frequency === 'weekly') date.setDate(date.getDate() + 7);
  if (frequency === 'monthly') {
    date.setDate(1);
    date.setMonth(date.getMonth() + 1);
    date.setDate(Math.min(day, new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()));
  }
  if (frequency === 'yearly') {
    date.setDate(1);
    date.setFullYear(date.getFullYear() + 1);
    date.setMonth(new Date(value + 'T12:00:00').getMonth());
    date.setDate(Math.min(day, new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()));
  }
  return dateKey(date);
}

export async function addEvent(db: SQLiteDatabase, title: string, date: string, startTime: string | null = null, endDate: string | null = null, frequency: 'none' | 'weekly' | 'monthly' | 'yearly' = 'none') {
  if (endDate && endDate < date) throw new Error('La date de fin doit être après la date de début.');
  const groupId = frequency === 'none' ? null : `event-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const duration = endDate ? Math.round((new Date(endDate + 'T12:00:00').getTime() - new Date(date + 'T12:00:00').getTime()) / 86400000) : 0;
  let occurrence = date;
  const horizon = new Date();
  horizon.setFullYear(horizon.getFullYear() + 5);
  const maxDate = dateKey(horizon);
  const createdIds: number[] = [];
  for (let index = 0; index < (frequency === 'none' ? 1 : 260); index += 1) {
    if (occurrence > maxDate || (index > 0 && frequency === 'none')) break;
    const result = await db.runAsync(
      'INSERT INTO calendar_events (title, date, end_date, source, category, start_time, recurrence_frequency, recurrence_group_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      title, occurrence, endDate ? shiftDateKey(occurrence, duration) : null, 'personal', 'personal', startTime, frequency, groupId, new Date().toISOString()
    );
    createdIds.push(result.lastInsertRowId);
    if (frequency === 'none') break;
    occurrence = nextRecurringDate(occurrence, frequency);
  }
  return createdIds;
}

export async function updateEvent(db: SQLiteDatabase, id: number, title: string, date: string, startTime: string | null, endDate: string | null) {
  if (endDate && endDate < date) throw new Error('La date de fin doit être après la date de début.');
  const event = await db.getFirstAsync<{ source: string }>('SELECT source FROM calendar_events WHERE id = ?', id);
  if (!event || event.source !== 'personal') throw new Error('Cet événement ne peut pas être modifié.');
  await db.runAsync(
    'UPDATE calendar_events SET title = ?, date = ?, end_date = ?, start_time = ?, recurrence_frequency = ?, recurrence_group_id = NULL WHERE id = ?',
    title.trim(), date, endDate, startTime, 'none', id
  );
}


export type RecurringEventSeries = { group_id: string; title: string; date: string; end_date: string | null; start_time: string | null; recurrence_frequency: 'weekly' | 'monthly' | 'yearly'; occurrence_count: number };
export type RecurringEventTaskTemplate = { id: number; title: string; lead_days: number };

export async function getRecurringEventSeries(db: SQLiteDatabase, groupId: string): Promise<RecurringEventSeries | null> {
  return (await db.getFirstAsync<RecurringEventSeries>(
    `SELECT recurrence_group_id AS group_id, MIN(title) AS title, MIN(date) AS date, MIN(end_date) AS end_date, MIN(start_time) AS start_time, MIN(recurrence_frequency) AS recurrence_frequency, COUNT(*) AS occurrence_count FROM calendar_events WHERE recurrence_group_id = ? GROUP BY recurrence_group_id`, groupId
  )) || null;
}

export async function getRecurringEventTaskTemplates(db: SQLiteDatabase, groupId: string): Promise<RecurringEventTaskTemplate[]> {
  return db.getAllAsync<RecurringEventTaskTemplate>('SELECT id, title, lead_days FROM recurring_event_task_templates WHERE group_id = ? ORDER BY id', groupId);
}

export async function updateRecurringEventSeries(db: SQLiteDatabase, groupId: string, title: string) {
  const clean = title.trim();
  if (!clean) throw new Error('Le nom de l’événement est obligatoire.');
  await db.runAsync('UPDATE calendar_events SET title = ? WHERE recurrence_group_id = ?', clean, groupId);
}

export async function addRecurringEventTaskTemplate(db: SQLiteDatabase, groupId: string, title: string, leadDays = 0) {
  const clean = title.trim();
  if (!clean) throw new Error('Le nom de la tâche est obligatoire.');
  const safeDays = Math.max(0, Math.min(365, Math.floor(leadDays) || 0));
  const result = await db.runAsync('INSERT INTO recurring_event_task_templates (group_id, title, created_at, lead_days) VALUES (?, ?, ?, ?)', groupId, clean, new Date().toISOString(), safeDays);
  const templateId = result.lastInsertRowId;
  const today = dateKey(new Date());
  const occurrences = await db.getAllAsync<{ id: number; date: string }>('SELECT id, date FROM calendar_events WHERE recurrence_group_id = ? AND date >= ? ORDER BY date', groupId, today);
  for (const occurrence of occurrences) {
    await db.runAsync("INSERT INTO tasks (title, day, done, created_at, event_id, recurrence_template_id, event_lead_days) VALUES (?, CASE WHEN date(?, '-' || ? || ' days') < date(?) THEN date(?) ELSE date(?, '-' || ? || ' days') END, 0, ?, ?, ?, ?)", clean, occurrence.date, safeDays, today, today, occurrence.date, safeDays, new Date().toISOString(), occurrence.id, templateId, safeDays);
  }
}

export async function updateRecurringEventTaskTemplateLeadDays(db: SQLiteDatabase, templateId: number, leadDays: number) {
  const safeDays = Math.max(0, Math.min(365, Math.floor(leadDays) || 0));
  const today = dateKey(new Date());
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE recurring_event_task_templates SET lead_days = ? WHERE id = ?', safeDays, templateId);
    await db.runAsync(`UPDATE tasks SET event_lead_days = ?, day = CASE WHEN date((SELECT date FROM calendar_events WHERE id = tasks.event_id), '-' || ? || ' days') < date(?) THEN date(?) ELSE date((SELECT date FROM calendar_events WHERE id = tasks.event_id), '-' || ? || ' days') END WHERE recurrence_template_id = ? AND done = 0 AND event_id IN (SELECT id FROM calendar_events WHERE date >= ?)`, safeDays, safeDays, today, today, safeDays, templateId, today);
  });
}

export async function deleteRecurringEventTaskTemplate(db: SQLiteDatabase, templateId: number) {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM task_reminders WHERE task_id IN (SELECT id FROM tasks WHERE recurrence_template_id = ?)', templateId);
    await db.runAsync('DELETE FROM tasks WHERE recurrence_template_id = ?', templateId);
    await db.runAsync('DELETE FROM recurring_event_task_templates WHERE id = ?', templateId);
  });
}

export async function deleteRecurringEventSeries(db: SQLiteDatabase, groupId: string) {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM task_reminders WHERE task_id IN (SELECT t.id FROM tasks t JOIN calendar_events e ON e.id = t.event_id WHERE e.recurrence_group_id = ?)', groupId);
    await db.runAsync('DELETE FROM tasks WHERE event_id IN (SELECT id FROM calendar_events WHERE recurrence_group_id = ?)', groupId);
    await db.runAsync('DELETE FROM calendar_events WHERE recurrence_group_id = ?', groupId);
    await db.runAsync('DELETE FROM recurring_event_task_templates WHERE group_id = ?', groupId);
  });
}

export async function addTaskToEvent(db: SQLiteDatabase, title: string, eventId: number, day: string) {
  await assertDayEditable(db, day);
  await db.runAsync(
    'INSERT INTO tasks (title, day, done, created_at, event_id) VALUES (?, ?, 0, ?, ?)',
    title, day, new Date().toISOString(), eventId
  );
}

export async function setTaskDone(db: SQLiteDatabase, id: number, done: boolean) {
  const task = await getTaskById(db, id);
  if (task) await assertDayEditable(db, task.day);
  await db.runAsync(
    'UPDATE tasks SET done = ?, completed_at = ? WHERE id = ?',
    done ? 1 : 0, done ? new Date().toISOString() : null, id
  );
}

export async function getTaskById(db: SQLiteDatabase, id: number): Promise<Task | null> {
  const row = await db.getFirstAsync<any>('SELECT t.id, t.title, t.day, t.done, t.created_at, t.completed_at, t.event_id, t.list_id, t.event_lead_days, t.table_id, t.account_id, t.is_priority, e.title AS event_title, e.date AS event_date FROM tasks t LEFT JOIN calendar_events e ON e.id = t.event_id WHERE t.id = ?', id);
  return row ? { ...row, done: row.done === 1, is_priority: row.is_priority === 1 } : null;
}

export type TaskList = { id: number; name: string; created_at: string; task_count: number; item_count: number };

export async function getTaskLists(db: SQLiteDatabase): Promise<TaskList[]> {
  return db.getAllAsync<TaskList>(
    'SELECT l.id, l.name, l.created_at, (SELECT COUNT(*) FROM tasks t WHERE t.list_id = l.id) AS task_count, (SELECT COUNT(*) FROM task_list_items i WHERE i.list_id = l.id) AS item_count FROM task_lists l ORDER BY l.name COLLATE NOCASE'
  );
}

export async function createTaskList(db: SQLiteDatabase, name: string) {
  const clean = name.trim();
  if (!clean) throw new Error('Le nom de la liste est obligatoire.');
  await db.runAsync('INSERT INTO task_lists (name, created_at) VALUES (?, ?)', clean, new Date().toISOString());
}

export type TaskListItem = { id: number; list_id: number; title: string; done: boolean; checked_at: string | null; created_at: string };

export async function getTaskListItems(db: SQLiteDatabase, listId: number): Promise<TaskListItem[]> {
  const today = dateKey(new Date());
  await db.runAsync('DELETE FROM task_list_items WHERE list_id = ? AND done = 1 AND checked_at IS NOT NULL AND substr(checked_at, 1, 10) < ?', listId, today);
  const rows = await db.getAllAsync<any>('SELECT id, list_id, title, done, checked_at, created_at FROM task_list_items WHERE list_id = ? ORDER BY done ASC, id ASC', listId);
  return rows.map(row => ({ ...row, done: row.done === 1 }));
}

export async function addTaskListItem(db: SQLiteDatabase, listId: number, title: string) {
  const clean = title.trim();
  if (!clean) throw new Error('Le texte de l’élément est obligatoire.');
  await db.runAsync('INSERT INTO task_list_items (list_id, title, done, created_at) VALUES (?, ?, 0, ?)', listId, clean, new Date().toISOString());
}

export async function setTaskListItemDone(db: SQLiteDatabase, id: number, done: boolean) {
  await db.runAsync('UPDATE task_list_items SET done = ?, checked_at = ? WHERE id = ?', done ? 1 : 0, done ? dateKey(new Date()) : null, id);
}

export async function deleteTaskListItem(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM task_list_items WHERE id = ?', id);
}

export async function renameTaskList(db: SQLiteDatabase, id: number, name: string) {
  const clean = name.trim();
  if (!clean) throw new Error('Le nom de la liste est obligatoire.');
  await db.runAsync('UPDATE task_lists SET name = ? WHERE id = ?', clean, id);
}

export async function deleteTaskList(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM task_list_items WHERE list_id = ?', id);
  await db.runAsync('UPDATE tasks SET list_id = NULL WHERE list_id = ?', id);
  await db.runAsync('DELETE FROM task_lists WHERE id = ?', id);
}

export async function getTasksForTable(db: SQLiteDatabase, tableId: number): Promise<Task[]> {
  const rows = await db.getAllAsync<any>('SELECT id, title, day, done, created_at, completed_at, event_id, list_id, table_id FROM tasks WHERE table_id = ? ORDER BY done ASC, day ASC, id ASC', tableId);
  return rows.map(row => ({ ...row, done: row.done === 1 }));
}

export async function getTasksForList(db: SQLiteDatabase, listId: number): Promise<Task[]> {
  const rows = await db.getAllAsync<any>(
    'SELECT id, title, day, done, created_at, completed_at, event_id, list_id FROM tasks WHERE list_id = ? ORDER BY done ASC, day ASC, id ASC',
    listId
  );
  return rows.map(row => ({ ...row, done: row.done === 1 }));
}

export async function setTaskEventLeadDays(db: SQLiteDatabase, taskId: number, days: number) {
  const task = await getTaskById(db, taskId);
  if (!task?.event_id) throw new Error('Cette tâche n’est pas associée à un événement.');
  await assertDayEditable(db, task.day);
  const safeDays = Math.max(0, Math.min(365, Math.floor(days)));
  const event = await db.getFirstAsync<{ date: string }>('SELECT date FROM calendar_events WHERE id = ?', task.event_id);
  if (!event) throw new Error('Événement introuvable.');
  const start = new Date(event.date + 'T12:00:00');
  start.setDate(start.getDate() - safeDays);
  const startDay = dateKey(start);
  const today = dateKey(new Date());
  await db.runAsync('UPDATE tasks SET event_lead_days = ?, day = ? WHERE id = ?', safeDays, startDay < today ? today : startDay, taskId);
}

export async function setTaskSpace(db: SQLiteDatabase, taskId: number, spaceType: 'list' | 'table' | 'account' | null, spaceId: number | null) {
  const task = await getTaskById(db, taskId);
  if (task) await assertDayEditable(db, task.day);
  if (spaceType === 'list' && spaceId !== null) {
    const exists = await db.getFirstAsync<{ id: number }>('SELECT id FROM task_lists WHERE id = ?', spaceId);
    if (!exists) throw new Error('Cette liste n’existe plus.');
  }
  if (spaceType === 'account' && spaceId !== null) {
    const exists = await db.getFirstAsync<{ id: number }>('SELECT id FROM couple_accounts WHERE id = ?', spaceId);
    if (!exists) throw new Error('Ce compte n’existe plus.');
  }
  if (spaceType === 'table' && spaceId !== null) {
    const exists = await db.getFirstAsync<{ id: number }>('SELECT id FROM space_tables WHERE id = ?', spaceId);
    if (!exists) throw new Error('Ce tableau n’existe plus.');
  }
  await db.runAsync('UPDATE tasks SET list_id = ?, table_id = ?, account_id = ? WHERE id = ?', spaceType === 'list' ? spaceId : null, spaceType === 'table' ? spaceId : null, spaceType === 'account' ? spaceId : null, taskId);
}

export async function setTaskList(db: SQLiteDatabase, taskId: number, listId: number | null) {
  const task = await getTaskById(db, taskId);
  if (task) await assertDayEditable(db, task.day);
  await setTaskSpace(db, taskId, listId === null ? null : 'list', listId);
}

export async function getTaskReminders(db: SQLiteDatabase, taskId: number): Promise<TaskReminder[]> {
  return db.getAllAsync<TaskReminder>('SELECT id, task_id, datetime, notification_id FROM task_reminders WHERE task_id = ? ORDER BY datetime ASC', taskId);
}

export async function setTaskPriority(db: SQLiteDatabase, id: number, priority: boolean) {
  const task = await getTaskById(db, id);
  if (task) await assertDayEditable(db, task.day);
  await db.runAsync('UPDATE tasks SET is_priority = ? WHERE id = ?', priority ? 1 : 0, id);
}

export async function updateTaskTitle(db: SQLiteDatabase, id: number, title: string) {
  const task = await getTaskById(db, id);
  if (task) await assertDayEditable(db, task.day);
  await db.runAsync('UPDATE tasks SET title = ? WHERE id = ?', title.trim(), id);
}

export async function clearTaskReminders(db: SQLiteDatabase, taskId: number) {
  const task = await getTaskById(db, taskId);
  if (task) await assertDayEditable(db, task.day);
  await db.runAsync('DELETE FROM task_reminders WHERE task_id = ?', taskId);
}

export async function addTaskReminder(db: SQLiteDatabase, taskId: number, datetime: string, notificationId: string | null) {
  const task = await getTaskById(db, taskId);
  if (task) await assertDayEditable(db, task.day);
  await db.runAsync('INSERT INTO task_reminders (task_id, datetime, notification_id) VALUES (?, ?, ?)', taskId, datetime, notificationId);
}

export async function deleteTask(db: SQLiteDatabase, id: number) {
  const task = await getTaskById(db, id);
  if (task) await assertDayEditable(db, task.day);
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM task_reminders WHERE task_id = ?', id);
    await db.runAsync('DELETE FROM tasks WHERE id = ?', id);
  });
}

export async function deleteEvent(db: SQLiteDatabase, id: number) {
  const linkedTasks = await db.getAllAsync<{ day: string }>('SELECT day FROM tasks WHERE event_id = ?', id);
  for (const task of linkedTasks) await assertDayEditable(db, task.day);
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM task_reminders WHERE task_id IN (SELECT id FROM tasks WHERE event_id = ?)', id);
    await db.runAsync('DELETE FROM tasks WHERE event_id = ?', id);
    await db.runAsync('DELETE FROM calendar_events WHERE id = ?', id);
  });
}


export type DailyCycle = { day: string; greeted: boolean; locked: boolean; rollover_count: number; locked_at: string | null };

export async function getDailyCycle(db: SQLiteDatabase, day: string): Promise<DailyCycle> {
  await db.runAsync('INSERT OR IGNORE INTO daily_cycles (day) VALUES (?)', day);
  const row = await db.getFirstAsync<any>('SELECT day, greeted, locked, rollover_count, locked_at FROM daily_cycles WHERE day = ?', day);
  return { ...row, greeted: row.greeted === 1, locked: row.locked === 1 };
}

// Évite que l'écran d'accueil et l'écran Bonjour ouvrent simultanément
// la même transaction lors du changement de journée.
const bonjourCyclePromises = new WeakMap<SQLiteDatabase, Map<string, Promise<number>>>();

export async function openBonjourCycle(db: SQLiteDatabase, day: string): Promise<number> {
  let pendingByDay = bonjourCyclePromises.get(db);
  if (!pendingByDay) {
    pendingByDay = new Map<string, Promise<number>>();
    bonjourCyclePromises.set(db, pendingByDay);
  }
  const pending = pendingByDay.get(day);
  if (pending) return pending;

  const operation = (async () => {
    let moved = 0;
    await db.withTransactionAsync(async () => {
      await db.runAsync('INSERT OR IGNORE INTO daily_cycles (day) VALUES (?)', day);
      const cycle = await db.getFirstAsync<{ greeted: number; locked: number; rollover_count: number }>('SELECT greeted, locked, rollover_count FROM daily_cycles WHERE day = ?', day);
      const alreadyGreeted = cycle?.greeted === 1;
      const regular = await db.runAsync('UPDATE tasks SET day = ? WHERE done = 0 AND event_id IS NULL AND day < ?', day, day);
      const eventTasks = await db.runAsync(`UPDATE tasks SET day = ? WHERE done = 0 AND event_id IS NOT NULL AND day < ? AND EXISTS (SELECT 1 FROM calendar_events e WHERE e.id = tasks.event_id AND date(e.date, '-' || tasks.event_lead_days || ' days') <= ?)`, day, day, day);
      const newlyMoved = regular.changes + eventTasks.changes;
      moved = (alreadyGreeted ? (cycle?.rollover_count ?? 0) : 0) + newlyMoved;
      await db.runAsync('UPDATE daily_cycles SET greeted = 1, rollover_count = ?, locked = 0, locked_at = NULL WHERE day = ?', moved, day);
    });
    return moved;
  })();

  pendingByDay.set(day, operation);
  try {
    return await operation;
  } finally {
    if (pendingByDay.get(day) === operation) pendingByDay.delete(day);
  }
}

export async function lockDailyCycle(db: SQLiteDatabase, day: string) {
  await db.runAsync('INSERT OR IGNORE INTO daily_cycles (day) VALUES (?)', day);
  await db.runAsync('UPDATE daily_cycles SET locked = 1, locked_at = ? WHERE day = ?', new Date().toISOString(), day);
}

export async function unlockDailyCycle(db: SQLiteDatabase, day: string) {
  await db.runAsync('UPDATE daily_cycles SET locked = 0, locked_at = NULL WHERE day = ?', day);
}

export async function getTasksForDay(db: SQLiteDatabase, day: string): Promise<Task[]> {
  const rows = await db.getAllAsync<any>('SELECT id, title, day, done, created_at, completed_at, event_id, list_id FROM tasks WHERE day = ? ORDER BY done ASC, id ASC', day);
  return rows.map(row => ({ ...row, done: row.done === 1 }));
}

export async function getRolledOverTasksForDay(db: SQLiteDatabase, day: string): Promise<Task[]> {
  const rows = await db.getAllAsync<any>(
    "SELECT id, title, day, done, created_at, completed_at, event_id, list_id FROM tasks WHERE day = ? AND done = 0 AND date(created_at) < date(?) ORDER BY id ASC",
    day, day
  );
  return rows.map(row => ({ ...row, done: row.done === 1 }));
}

export async function getEventsForDay(db: SQLiteDatabase, day: string): Promise<CalendarEvent[]> {
  return db.getAllAsync<CalendarEvent>(
    "SELECT id, title, date, source, category, start_time, end_time, end_date FROM calendar_events WHERE date <= ? AND COALESCE(end_date, date) >= ? ORDER BY CASE source WHEN 'personal' THEN 0 WHEN 'french' THEN 1 WHEN 'school' THEN 2 ELSE 3 END, start_time, title",
    day, day
  );
}

export async function assertDayEditable(db: SQLiteDatabase, day: string) {
  const row = await db.getFirstAsync<{ locked: number }>('SELECT locked FROM daily_cycles WHERE day = ?', day);
  if (row?.locked === 1) throw new Error('Cette journée est clôturée. Les tâches seront de nouveau modifiables après Bonjour demain.');
}


export async function getOpenTasksBeforeDay(db: SQLiteDatabase, day: string): Promise<Task[]> {
  const rows = await db.getAllAsync<any>(
    'SELECT id, title, day, done, created_at, completed_at, event_id, list_id FROM tasks WHERE done = 0 AND event_id IS NULL AND day < ? ORDER BY day ASC, id ASC',
    day
  );
  return rows.map(row => ({ ...row, done: row.done === 1 }));
}

export type CoupleAccount = { id:number; name:string; salary_a:number; salary_b:number; person_a:string; person_b:string; created_at:string };
export type CoupleExpense = { id:number; account_id:number; month:string; title:string; amount:number; source:'shared'|'personal_a'|'personal_b'; created_at:string };
export async function getCoupleAccounts(db:SQLiteDatabase):Promise<CoupleAccount[]> { return db.getAllAsync<CoupleAccount>('SELECT * FROM couple_accounts ORDER BY name COLLATE NOCASE'); }
export async function createCoupleAccount(db:SQLiteDatabase,name:string) { const clean=name.trim(); if(!clean) throw new Error('Nom obligatoire.'); await db.runAsync('INSERT INTO couple_accounts(name,created_at) VALUES(?,?)',clean,new Date().toISOString()); }
export async function getCoupleAccount(db:SQLiteDatabase,id:number):Promise<CoupleAccount|null> { return (await db.getFirstAsync<CoupleAccount>('SELECT * FROM couple_accounts WHERE id=?',id))??null; }
export async function updateCoupleAccount(db:SQLiteDatabase,id:number,a:number,b:number,personA:string,personB:string) { if(a<0||b<0||!Number.isFinite(a)||!Number.isFinite(b)) throw new Error('Salaires invalides.'); await db.runAsync('UPDATE couple_accounts SET salary_a=?,salary_b=?,person_a=?,person_b=? WHERE id=?',a,b,personA.trim()||'Personne A',personB.trim()||'Personne B',id); }
export async function getCoupleExpenses(db:SQLiteDatabase,id:number,month:string):Promise<CoupleExpense[]> { return db.getAllAsync<CoupleExpense>('SELECT * FROM couple_expenses WHERE account_id=? AND month=? ORDER BY id DESC',id,month); }
export async function addCoupleExpense(db:SQLiteDatabase,id:number,month:string,title:string,amount:number,source:CoupleExpense['source']) { const clean=title.trim(); if(!clean||!Number.isFinite(amount)||amount<=0) throw new Error('Renseigne un libellé et un montant positif.'); await db.runAsync('INSERT INTO couple_expenses(account_id,month,title,amount,source,created_at) VALUES(?,?,?,?,?,?)',id,month,clean,amount,source,new Date().toISOString()); }
export async function deleteCoupleExpense(db:SQLiteDatabase,id:number) { await db.runAsync('DELETE FROM couple_expenses WHERE id=?',id); }
export async function renameCoupleAccount(db:SQLiteDatabase,id:number,name:string) { const clean=name.trim(); if(!clean) throw new Error('Nom obligatoire.'); await db.runAsync('UPDATE couple_accounts SET name=? WHERE id=?',clean,id); }
export async function deleteCoupleAccount(db:SQLiteDatabase,id:number) { await db.runAsync('DELETE FROM couple_accounts WHERE id=?',id); }

export type SpaceTable = { id: number; name: string; row_count: number; column_count: number; created_at: string };
export type SpaceTableCell = { row_index: number; column_index: number; content: string };

export async function getSpaceTables(db: SQLiteDatabase): Promise<SpaceTable[]> {
  return db.getAllAsync<SpaceTable>('SELECT id, name, row_count, column_count, created_at FROM space_tables ORDER BY name COLLATE NOCASE');
}

export async function createSpaceTable(db: SQLiteDatabase, name: string) {
  const clean = name.trim();
  if (!clean) throw new Error('Le nom du tableau est obligatoire.');
  await db.runAsync('INSERT INTO space_tables (name, row_count, column_count, created_at) VALUES (?, 4, 3, ?)', clean, new Date().toISOString());
}

export async function renameSpaceTable(db: SQLiteDatabase, id: number, name: string) {
  const clean = name.trim();
  if (!clean) throw new Error('Le nom du tableau est obligatoire.');
  await db.runAsync('UPDATE space_tables SET name = ? WHERE id = ?', clean, id);
}

export async function deleteSpaceTable(db: SQLiteDatabase, id: number) {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM space_table_cells WHERE table_id = ?', id);
    await db.runAsync('DELETE FROM space_tables WHERE id = ?', id);
  });
}

export async function getSpaceTable(db: SQLiteDatabase, id: number): Promise<SpaceTable | null> {
  return (await db.getFirstAsync<SpaceTable>('SELECT id, name, row_count, column_count, created_at FROM space_tables WHERE id = ?', id)) ?? null;
}

export async function getSpaceTableCells(db: SQLiteDatabase, id: number): Promise<SpaceTableCell[]> {
  return db.getAllAsync<SpaceTableCell>('SELECT row_index, column_index, content FROM space_table_cells WHERE table_id = ? ORDER BY row_index, column_index', id);
}

export async function setSpaceTableCell(db: SQLiteDatabase, id: number, row: number, column: number, content: string) {
  await db.runAsync('INSERT INTO space_table_cells (table_id, row_index, column_index, content) VALUES (?, ?, ?, ?) ON CONFLICT(table_id, row_index, column_index) DO UPDATE SET content = excluded.content', id, row, column, content);
}

export async function resizeSpaceTable(db: SQLiteDatabase, id: number, rows: number, columns: number) {
  const safeRows = Math.max(1, Math.min(30, Math.floor(rows)));
  const safeColumns = Math.max(1, Math.min(12, Math.floor(columns)));
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE space_tables SET row_count = ?, column_count = ? WHERE id = ?', safeRows, safeColumns, id);
    await db.runAsync('DELETE FROM space_table_cells WHERE table_id = ? AND (row_index >= ? OR column_index >= ?)', id, safeRows, safeColumns);
  });
}


export type EventTypeTemplate = { id: number; name: string; tasks: { id: number; title: string }[] };

export async function getEventTypeTemplates(db: SQLiteDatabase): Promise<EventTypeTemplate[]> {
  const templates = await db.getAllAsync<{ id: number; name: string }>('SELECT id, name FROM event_type_templates ORDER BY name COLLATE NOCASE');
  return Promise.all(templates.map(async item => ({
    ...item,
    tasks: await db.getAllAsync<{ id: number; title: string }>('SELECT id, title FROM event_type_template_tasks WHERE template_id = ? ORDER BY id', item.id),
  })));
}

export async function saveEventTypeTemplate(db: SQLiteDatabase, name: string, taskTitles: string[], templateId?: number) {
  const cleanName = name.trim();
  if (!cleanName) throw new Error('Le nom du modèle est obligatoire.');
  const cleanTasks = taskTitles.map(value => value.trim()).filter(Boolean);
  await db.withTransactionAsync(async () => {
    let resolvedId = templateId;
    if (resolvedId !== undefined) {
      await db.runAsync('UPDATE event_type_templates SET name = ? WHERE id = ?', cleanName, resolvedId);
      await db.runAsync('DELETE FROM event_type_template_tasks WHERE template_id = ?', resolvedId);
    } else {
      const result = await db.runAsync('INSERT INTO event_type_templates (name, created_at) VALUES (?, ?)', cleanName, new Date().toISOString());
      resolvedId = result.lastInsertRowId;
    }
    for (const title of cleanTasks) await db.runAsync('INSERT INTO event_type_template_tasks (template_id, title, created_at) VALUES (?, ?, ?)', resolvedId, title, new Date().toISOString());
  });
}

export async function deleteEventTypeTemplate(db: SQLiteDatabase, templateId: number) {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM event_type_template_tasks WHERE template_id = ?', templateId);
    await db.runAsync('DELETE FROM event_type_templates WHERE id = ?', templateId);
  });
}

export async function applyEventTypeTemplateToEvent(db: SQLiteDatabase, templateId: number, eventId: number) {
  const event = await db.getFirstAsync<{ date: string }>('SELECT date FROM calendar_events WHERE id = ?', eventId);
  if (!event) throw new Error('Occurrence introuvable.');
  const rows = await db.getAllAsync<{ title: string }>('SELECT title FROM event_type_template_tasks WHERE template_id = ? ORDER BY id', templateId);
  for (const row of rows) await db.runAsync('INSERT INTO tasks (title, day, done, created_at, event_id) VALUES (?, ?, 0, ?, ?)', row.title, event.date, new Date().toISOString(), eventId);
}
