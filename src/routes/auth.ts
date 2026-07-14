import { Router } from "express";
import type { Db } from "../db.js";
import { hashPassword, verifyPassword, signToken } from "../auth.js";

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
    const user = db
      .prepare("SELECT id, passwordHash FROM users WHERE email = ?")
      .get(email) as { id: number; passwordHash: string } | undefined;
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: "invalid_credentials" });
      return;
    }
    const token = signToken(user.id);
    res.status(200).json({ token });
  });

  return router;
}
