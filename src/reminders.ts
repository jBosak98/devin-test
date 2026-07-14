import type { Db } from "./db.js";
import type { EmailService } from "./email.js";

interface OverdueTaskRow {
  id: number;
  title: string;
  dueDate: string;
  email: string;
}

export function checkOverdueTasksAndSendReminders(
  db: Db,
  emailService: EmailService,
  now: Date = new Date()
): void {
  const nowIso = now.toISOString();
  const overdue = db
    .prepare(
      `SELECT tasks.id as id, tasks.title as title, tasks.dueDate as dueDate, users.email as email
       FROM tasks
       JOIN users ON users.id = tasks.userId
       WHERE tasks.status = 'pending'
         AND tasks.dueDate IS NOT NULL
         AND tasks.dueDate < ?
         AND tasks.reminderSentAt IS NULL`
    )
    .all(nowIso) as OverdueTaskRow[];

  const markSent = db.prepare("UPDATE tasks SET reminderSentAt = ? WHERE id = ?");

  for (const task of overdue) {
    emailService.send(
      task.email,
      `Zadanie "${task.title}" jest przeterminowane`,
      `Zadanie "${task.title}" miało termin ${task.dueDate} i nadal nie zostało ukończone.`
    );
    markSent.run(nowIso, task.id);
  }
}
