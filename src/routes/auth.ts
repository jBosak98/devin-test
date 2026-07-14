import { Router } from "express";
import type { Db } from "../db.js";
import { hashPassword, verifyPassword, signToken } from "../auth.js";
import { RateLimiter } from "../rateLimiter.js";

const LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_RATE_LIMIT_MAX_ATTEMPTS = 5;

export function authRouter(db: Db): Router {
  const router = Router();
  const loginRateLimiter = new RateLimiter({
    windowMs: LOGIN_RATE_LIMIT_WINDOW_MS,
    maxAttempts: LOGIN_RATE_LIMIT_MAX_ATTEMPTS,
  });

  router.post("/register", (req, res) => {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      res.status(400).json({ error: "email_and_password_required" });
      return;
    }
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (existing) {
      res.status(409).json({ error: "email_taken" });
      return;
    }
    const passwordHash = hashPassword(password);
    const info = db
      .prepare("INSERT INTO users (email, passwordHash) VALUES (?, ?)")
      .run(email, passwordHash);
    const token = signToken(Number(info.lastInsertRowid));
    res.status(201).json({ token });
  });

  router.post("/login", (req, res) => {
    const { email, password } = req.body ?? {};

    if (email && loginRateLimiter.isBlocked(email)) {
      res.status(429).json({ error: "too_many_attempts" });
      return;
    }

    const user = db
      .prepare("SELECT id, passwordHash FROM users WHERE email = ?")
      .get(email) as { id: number; passwordHash: string } | undefined;
    if (!user || !verifyPassword(password, user.passwordHash)) {
      if (email) {
        loginRateLimiter.recordFailure(email);
      }
      res.status(401).json({ error: "invalid_credentials" });
      return;
    }
    const token = signToken(user.id);
    res.status(200).json({ token });
  });

  return router;
}
