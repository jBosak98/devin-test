import { Router } from "express";
import type { Db } from "../db.js";
import { hashPassword, verifyPassword, signToken } from "../auth.js";

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOGIN_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

export function authRouter(db: Db): Router {
  const router = Router();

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
    const windowStart = Date.now() - LOGIN_ATTEMPT_WINDOW_MS;
    db.prepare("DELETE FROM failed_login_attempts WHERE attemptedAt <= ?").run(windowStart);
    const { attempts } = db
      .prepare(
        "SELECT COUNT(*) AS attempts FROM failed_login_attempts WHERE email = ? AND attemptedAt > ?"
      )
      .get(email, windowStart) as { attempts: number };
    if (attempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
      res.status(429).json({ error: "too_many_attempts" });
      return;
    }
    const user = db
      .prepare("SELECT id, passwordHash FROM users WHERE email = ?")
      .get(email) as { id: number; passwordHash: string } | undefined;
    if (!user || !verifyPassword(password, user.passwordHash)) {
      db.prepare("INSERT INTO failed_login_attempts (email, attemptedAt) VALUES (?, ?)").run(
        email,
        Date.now()
      );
      res.status(401).json({ error: "invalid_credentials" });
      return;
    }
    const token = signToken(user.id);
    res.status(200).json({ token });
  });

  return router;
}
