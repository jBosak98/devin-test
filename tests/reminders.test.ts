import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createDb } from "../src/db.js";
import { InMemoryEmailService } from "../src/email.js";
import { checkOverdueTasksAndSendReminders } from "../src/reminders.js";

async function registerAndLogin(app: ReturnType<typeof createApp>, email: string) {
  const res = await request(app)
    .post("/auth/register")
    .send({ email, password: "secret123" });
  return res.body.token as string;
}

describe("overdue task reminders", () => {
  it("sends a reminder for a pending task past its due date", async () => {
    const db = createDb();
    const app = createApp(db);
    const token = await registerAndLogin(app, "owner@example.com");
    const created = await request(app)
      .post("/tasks")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Overdue task", dueDate: "2020-01-01T00:00:00.000Z" });

    const emailService = new InMemoryEmailService();
    checkOverdueTasksAndSendReminders(db, emailService, new Date("2020-01-02T00:00:00.000Z"));

    expect(emailService.sent).toHaveLength(1);
    expect(emailService.sent[0].to).toBe("owner@example.com");
    expect(emailService.sent[0].subject).toContain("Overdue task");
    void created;
  });

  it("does not send a reminder for a task that is not yet due", async () => {
    const db = createDb();
    const app = createApp(db);
    const token = await registerAndLogin(app, "owner@example.com");
    await request(app)
      .post("/tasks")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Future task", dueDate: "2099-01-01T00:00:00.000Z" });

    const emailService = new InMemoryEmailService();
    checkOverdueTasksAndSendReminders(db, emailService, new Date("2020-01-02T00:00:00.000Z"));

    expect(emailService.sent).toHaveLength(0);
  });

  it("does not send a reminder for a task that is already done", async () => {
    const db = createDb();
    const app = createApp(db);
    const token = await registerAndLogin(app, "owner@example.com");
    const created = await request(app)
      .post("/tasks")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Done task", dueDate: "2020-01-01T00:00:00.000Z" });
    await request(app)
      .patch(`/tasks/${created.body.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "done" });

    const emailService = new InMemoryEmailService();
    checkOverdueTasksAndSendReminders(db, emailService, new Date("2020-01-02T00:00:00.000Z"));

    expect(emailService.sent).toHaveLength(0);
  });

  it("does not send a duplicate reminder on a second run", async () => {
    const db = createDb();
    const app = createApp(db);
    const token = await registerAndLogin(app, "owner@example.com");
    await request(app)
      .post("/tasks")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Overdue task", dueDate: "2020-01-01T00:00:00.000Z" });

    const emailService = new InMemoryEmailService();
    const checkTime = new Date("2020-01-02T00:00:00.000Z");
    checkOverdueTasksAndSendReminders(db, emailService, checkTime);
    checkOverdueTasksAndSendReminders(db, emailService, checkTime);

    expect(emailService.sent).toHaveLength(1);
  });
});
