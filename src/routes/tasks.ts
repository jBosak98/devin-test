import { Router } from "express";
import type { Db } from "../db.js";
import { authenticate, type AuthedRequest } from "../middleware/authenticate.js";

export function tasksRouter(db: Db): Router {
  const router = Router();
  router.use(authenticate);

  router.post("/", (req: AuthedRequest, res) => {
    const { title, description, dueDate } = req.body ?? {};
    if (!title) {
      res.status(400).json({ error: "title_required" });
      return;
    }
    const info = db
      .prepare(
        "INSERT INTO tasks (userId, title, description, dueDate, status) VALUES (?, ?, ?, ?, 'pending')"
      )
      .run(req.userId, title, description ?? null, dueDate ?? null);
    const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(info.lastInsertRowid);
    res.status(201).json(task);
  });

  router.get("/", (req: AuthedRequest, res) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const pageSize = Math.max(1, Number(req.query.pageSize ?? 10));
    const offset = (page - 1) * pageSize;
    const items = db
      .prepare("SELECT * FROM tasks WHERE userId = ? ORDER BY id LIMIT ? OFFSET ?")
      .all(req.userId, pageSize, offset);
    const { total } = db
      .prepare("SELECT COUNT(*) as total FROM tasks WHERE userId = ?")
      .get(req.userId) as { total: number };
    res.status(200).json({ items, total, page, pageSize });
  });

  router.get("/:id", (req: AuthedRequest, res) => {
    const task = db
      .prepare("SELECT * FROM tasks WHERE id = ? AND userId = ?")
      .get(req.params.id, req.userId);
    if (!task) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    res.status(200).json(task);
  });

  router.patch("/:id", (req: AuthedRequest, res) => {
    const existing = db
      .prepare("SELECT * FROM tasks WHERE id = ? AND userId = ?")
      .get(req.params.id, req.userId) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    const { title, description, dueDate, status } = req.body ?? {};
    db.prepare(
      "UPDATE tasks SET title = ?, description = ?, dueDate = ?, status = ? WHERE id = ?"
    ).run(
      title ?? existing.title,
      description ?? existing.description,
      dueDate ?? existing.dueDate,
      status ?? existing.status,
      req.params.id
    );
    const updated = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);
    res.status(200).json(updated);
  });

  router.delete("/:id", (req: AuthedRequest, res) => {
    const existing = db
      .prepare("SELECT id FROM tasks WHERE id = ? AND userId = ?")
      .get(req.params.id, req.userId);
    if (!existing) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    db.prepare("DELETE FROM tasks WHERE id = ?").run(req.params.id);
    res.status(204).send();
  });

  return router;
}
