import { describe, expect, it } from "vitest";
import { createDb, type Db } from "../src/db.js";
import { InMemoryEmailService } from "../src/email.js";
import { checkOverdueTasks } from "../src/overdueReminders.js";

function createUser(db: Db, email: string): number {
  const result = db
    .prepare("INSERT INTO users (email, passwordHash) VALUES (?, ?)")
    .run(email, "unused");
  return Number(result.lastInsertRowid);
}

function createTask(
  db: Db,
  userId: number,
  title: string,
  dueDate: string | null,
  status: string = "pending"
): number {
  const result = db
    .prepare(
      "INSERT INTO tasks (userId, title, dueDate, status) VALUES (?, ?, ?, ?)"
    )
    .run(userId, title, dueDate, status);
  return Number(result.lastInsertRowid);
}

describe("overdue task reminders", () => {
  it("sends reminders only for pending tasks past their due date", () => {
    const db = createDb();
    const emailService = new InMemoryEmailService();
    const ownerId = createUser(db, "owner@example.com");
    const overdueTaskId = createTask(
      db,
      ownerId,
      "Submit report",
      "2026-01-01T12:00:00.000Z"
    );
    createTask(db, ownerId, "Future task", "2026-01-03T12:00:00.000Z");
    createTask(db, ownerId, "Completed task", "2026-01-01T12:00:00.000Z", "done");
    createTask(db, ownerId, "No deadline", null);

    const sentCount = checkOverdueTasks(
      db,
      emailService,
      new Date("2026-01-02T12:00:00.000Z")
    );

    expect(sentCount).toBe(1);
    expect(emailService.sent).toEqual([
      {
        to: "owner@example.com",
        subject: "Task overdue: Submit report",
        body: 'Your task "Submit report" was due on 2026-01-01T12:00:00.000Z.',
      },
    ]);
    const task = db
      .prepare("SELECT reminderSentAt FROM tasks WHERE id = ?")
      .get(overdueTaskId) as { reminderSentAt: string | null };
    expect(task.reminderSentAt).toBe("2026-01-02T12:00:00.000Z");
  });

  it("does not send another reminder for a task already processed", () => {
    const db = createDb();
    const emailService = new InMemoryEmailService();
    const ownerId = createUser(db, "owner@example.com");
    createTask(db, ownerId, "Submit report", "2026-01-01T12:00:00.000Z");

    const firstRun = checkOverdueTasks(
      db,
      emailService,
      new Date("2026-01-02T12:00:00.000Z")
    );
    const secondRun = checkOverdueTasks(
      db,
      emailService,
      new Date("2026-01-03T12:00:00.000Z")
    );

    expect(firstRun).toBe(1);
    expect(secondRun).toBe(0);
    expect(emailService.sent).toHaveLength(1);
  });
});
