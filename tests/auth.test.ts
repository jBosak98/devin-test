import { afterEach, describe, it, expect, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createDb } from "../src/db.js";

describe("auth", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("registers a new user and returns a token", async () => {
    const app = createApp(createDb());
    const res = await request(app)
      .post("/auth/register")
      .send({ email: "a@example.com", password: "secret123" });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTypeOf("string");
  });

  it("rejects duplicate email registration", async () => {
    const app = createApp(createDb());
    await request(app).post("/auth/register").send({ email: "a@example.com", password: "secret123" });
    const res = await request(app)
      .post("/auth/register")
      .send({ email: "a@example.com", password: "other" });
    expect(res.status).toBe(409);
  });

  it("logs in with correct credentials", async () => {
    const app = createApp(createDb());
    await request(app).post("/auth/register").send({ email: "a@example.com", password: "secret123" });
    const res = await request(app)
      .post("/auth/login")
      .send({ email: "a@example.com", password: "secret123" });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTypeOf("string");
  });

  it("rejects login with wrong password", async () => {
    const app = createApp(createDb());
    await request(app).post("/auth/register").send({ email: "a@example.com", password: "secret123" });
    const res = await request(app)
      .post("/auth/login")
      .send({ email: "a@example.com", password: "wrong" });
    expect(res.status).toBe(401);
  });

  it("rate limits an email after five failed login attempts", async () => {
    const app = createApp(createDb());
    await request(app).post("/auth/register").send({ email: "a@example.com", password: "secret123" });

    for (let attempt = 0; attempt < 5; attempt++) {
      const res = await request(app)
        .post("/auth/login")
        .send({ email: "a@example.com", password: "wrong" });
      expect(res.status).toBe(401);
    }

    const limited = await request(app)
      .post("/auth/login")
      .send({ email: "a@example.com", password: "wrong" });
    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({ error: "too_many_attempts" });
  });

  it("resets the failed login limit after fifteen minutes", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const app = createApp(createDb());
    await request(app).post("/auth/register").send({ email: "a@example.com", password: "secret123" });

    for (let attempt = 0; attempt < 5; attempt++) {
      await request(app)
        .post("/auth/login")
        .send({ email: "a@example.com", password: "wrong" });
    }

    vi.advanceTimersByTime(15 * 60 * 1000);

    const res = await request(app)
      .post("/auth/login")
      .send({ email: "a@example.com", password: "wrong" });
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "invalid_credentials" });
  });
});
