import type { Db } from "./db.js";
import type { EmailService } from "./email.js";

interface OverdueTask {
  id: number;
  title: string;
  dueDate: string;
  ownerEmail: string;
}

export function checkOverdueTasks(
  db: Db,
  emailService: EmailService,
  now: Date = new Date()
): number {
  const tasks = db
    .prepare(
      `SELECT tasks.id, tasks.title, tasks.dueDate, users.email AS ownerEmail
       FROM tasks
       JOIN users ON users.id = tasks.userId
       WHERE tasks.status = 'pending'
         AND tasks.dueDate IS NOT NULL
         AND datetime(tasks.dueDate) < datetime(?)
         AND tasks.reminderSentAt IS NULL`
    )
    .all(now.toISOString()) as OverdueTask[];

  const markSent = db.prepare(
    "UPDATE tasks SET reminderSentAt = ? WHERE id = ? AND reminderSentAt IS NULL"
  );

  for (const task of tasks) {
    emailService.send(
      task.ownerEmail,
      `Task overdue: ${task.title}`,
      `Your task "${task.title}" was due on ${task.dueDate}.`
    );
    markSent.run(now.toISOString(), task.id);
  }

  return tasks.length;
}

export function startOverdueReminderJob(
  db: Db,
  emailService: EmailService,
  intervalMs: number = 60_000
): NodeJS.Timeout {
  const run = () => {
    try {
      checkOverdueTasks(db, emailService);
    } catch (error) {
      console.error("failed to check overdue tasks", error);
    }
  };

  run();
  return setInterval(run, intervalMs);
}
