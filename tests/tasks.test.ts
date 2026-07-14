import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createDb } from "../src/db.js";

async function registerAndLogin(app: ReturnType<typeof createApp>) {
  const res = await request(app)
    .post("/auth/register")
    .send({ email: "a@example.com", password: "secret123" });
  return res.body.token as string;
}

describe("tasks", () => {
  it("creates and fetches a task", async () => {
    const app = createApp(createDb());
    const token = await registerAndLogin(app);
    const created = await request(app)
      .post("/tasks")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Write plan" });
    expect(created.status).toBe(201);
    const fetched = await request(app)
      .get(`/tasks/${created.body.id}`)
      .set("Authorization", `Bearer ${token}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.title).toBe("Write plan");
  });

  it("paginates tasks without skipping or duplicating records", async () => {
    const app = createApp(createDb());
    const token = await registerAndLogin(app);
    for (let i = 1; i <= 5; i++) {
      await request(app)
        .post("/tasks")
        .set("Authorization", `Bearer ${token}`)
        .send({ title: `Task ${i}` });
    }
    const page1 = await request(app)
      .get("/tasks?page=1&pageSize=2")
      .set("Authorization", `Bearer ${token}`);
    const page2 = await request(app)
      .get("/tasks?page=2&pageSize=2")
      .set("Authorization", `Bearer ${token}`);
    expect(page1.body.items.map((t: { title: string }) => t.title)).toEqual([
      "Task 1",
      "Task 2",
    ]);
    expect(page2.body.items.map((t: { title: string }) => t.title)).toEqual([
      "Task 3",
      "Task 4",
    ]);
    expect(page1.body.total).toBe(5);
  });

  it("rejects fetching another user's task", async () => {
    const app = createApp(createDb());
    const token = await registerAndLogin(app);
    const created = await request(app)
      .post("/tasks")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Private" });
    const otherRes = await request(app)
      .post("/auth/register")
      .send({ email: "b@example.com", password: "secret123" });
    const otherToken = otherRes.body.token as string;
    const fetched = await request(app)
      .get(`/tasks/${created.body.id}`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(fetched.status).toBe(404);
  });

  it("updates task status", async () => {
    const app = createApp(createDb());
    const token = await registerAndLogin(app);
    const created = await request(app)
      .post("/tasks")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Ship it" });
    const patched = await request(app)
      .patch(`/tasks/${created.body.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "done" });
    expect(patched.body.status).toBe("done");
  });

  it("deletes a task", async () => {
    const app = createApp(createDb());
    const token = await registerAndLogin(app);
    const created = await request(app)
      .post("/tasks")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Delete me" });
    const deleted = await request(app)
      .delete(`/tasks/${created.body.id}`)
      .set("Authorization", `Bearer ${token}`);
    expect(deleted.status).toBe(204);
  });
});
