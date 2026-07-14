import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createDb } from "../src/db.js";

describe("auth", () => {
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

  describe("login rate limiting", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("returns 429 after 5 failed login attempts for the same email within 15 minutes", async () => {
      const app = createApp(createDb());
      await request(app).post("/auth/register").send({ email: "a@example.com", password: "secret123" });

      for (let i = 0; i < 5; i++) {
        const res = await request(app)
          .post("/auth/login")
          .send({ email: "a@example.com", password: "wrong" });
        expect(res.status).toBe(401);
      }

      const blockedRes = await request(app)
        .post("/auth/login")
        .send({ email: "a@example.com", password: "wrong" });
      expect(blockedRes.status).toBe(429);
      expect(blockedRes.body).toEqual({ error: "too_many_attempts" });

      // Even a correct password should be blocked once the limit is hit.
      const blockedCorrectRes = await request(app)
        .post("/auth/login")
        .send({ email: "a@example.com", password: "secret123" });
      expect(blockedCorrectRes.status).toBe(429);
    });

    it("does not count successful logins toward the rate limit", async () => {
      const app = createApp(createDb());
      await request(app).post("/auth/register").send({ email: "a@example.com", password: "secret123" });

      for (let i = 0; i < 10; i++) {
        const res = await request(app)
          .post("/auth/login")
          .send({ email: "a@example.com", password: "secret123" });
        expect(res.status).toBe(200);
      }
    });

    it("only rate limits the offending email, not other accounts", async () => {
      const app = createApp(createDb());
      await request(app).post("/auth/register").send({ email: "a@example.com", password: "secret123" });
      await request(app).post("/auth/register").send({ email: "b@example.com", password: "secret456" });

      for (let i = 0; i < 5; i++) {
        await request(app).post("/auth/login").send({ email: "a@example.com", password: "wrong" });
      }
      const aRes = await request(app).post("/auth/login").send({ email: "a@example.com", password: "wrong" });
      expect(aRes.status).toBe(429);

      const bRes = await request(app).post("/auth/login").send({ email: "b@example.com", password: "secret456" });
      expect(bRes.status).toBe(200);
    });

    it("resets the limit after the 15 minute window elapses", async () => {
      const app = createApp(createDb());
      await request(app).post("/auth/register").send({ email: "a@example.com", password: "secret123" });

      for (let i = 0; i < 5; i++) {
        await request(app).post("/auth/login").send({ email: "a@example.com", password: "wrong" });
      }

      const blockedRes = await request(app)
        .post("/auth/login")
        .send({ email: "a@example.com", password: "wrong" });
      expect(blockedRes.status).toBe(429);

      // Advance past the 15 minute window.
      vi.advanceTimersByTime(15 * 60 * 1000 + 1);

      const afterWindowRes = await request(app)
        .post("/auth/login")
        .send({ email: "a@example.com", password: "secret123" });
      expect(afterWindowRes.status).toBe(200);
      expect(afterWindowRes.body.token).toBeTypeOf("string");
    });
  });
});
