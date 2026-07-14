import { describe, it, expect } from "vitest";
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
});
