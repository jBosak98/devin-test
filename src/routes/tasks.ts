import { Router } from "express";
import type { Db } from "../db.js";
import { authenticate, type AuthedRequest } from "../middleware/authenticate.js";

export function tasksRouter(db: Db): Router {
  const router = Router();
  router.use(authenticate);

  router.post("/", (req: AuthedRequest, res) => {
    if (!req.body || !req.body.title || typeof req.body.title !== "string" || req.body.title.length === 0) {
      res.status(400).json({ error: "title_required" });
      return;
    }
    let description = null;
    if (req.body.description !== undefined && req.body.description !== null) {
      description = req.body.description;
    }
    let dueDate = null;
    if (req.body.dueDate !== undefined && req.body.dueDate !== null) {
      dueDate = req.body.dueDate;
    }
    const stmt = db.prepare(
      "INSERT INTO tasks (userId, title, description, dueDate, status) VALUES (?, ?, ?, ?, 'pending')"
    );
    const info = stmt.run(req.userId, req.body.title, description, dueDate);
    const getStmt = db.prepare("SELECT * FROM tasks WHERE id = ?");
    const task = getStmt.get(info.lastInsertRowid);
    res.status(201).json(task);
  });

  router.get("/", (req: AuthedRequest, res) => {
    let page = 1;
    if (req.query.page !== undefined) {
      page = Number(req.query.page);
      if (isNaN(page) || page < 1) page = 1;
    }
    let pageSize = 10;
    if (req.query.pageSize !== undefined) {
      pageSize = Number(req.query.pageSize);
      if (isNaN(pageSize) || pageSize < 1) pageSize = 10;
    }
    const offset = (page - 1) * pageSize;
    const itemsStmt = db.prepare("SELECT * FROM tasks WHERE userId = ? ORDER BY id LIMIT ? OFFSET ?");
    const items = itemsStmt.all(req.userId, pageSize, offset);
    const countStmt = db.prepare("SELECT COUNT(*) as total FROM tasks WHERE userId = ?");
    const countRow = countStmt.get(req.userId) as { total: number };
    res.status(200).json({ items: items, total: countRow.total, page: page, pageSize: pageSize });
  });

  router.get("/:id", (req: AuthedRequest, res) => {
    const stmt = db.prepare("SELECT * FROM tasks WHERE id = ? AND userId = ?");
    const task = stmt.get(req.params.id, req.userId);
    if (!task) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    res.status(200).json(task);
  });

  router.patch("/:id", (req: AuthedRequest, res) => {
    const existingStmt = db.prepare("SELECT * FROM tasks WHERE id = ? AND userId = ?");
    const existing = existingStmt.get(req.params.id, req.userId) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    let title = existing.title;
    if (req.body && req.body.title !== undefined) title = req.body.title;
    let description = existing.description;
    if (req.body && req.body.description !== undefined) description = req.body.description;
    let dueDate = existing.dueDate;
    if (req.body && req.body.dueDate !== undefined) dueDate = req.body.dueDate;
    let status = existing.status;
    if (req.body && req.body.status !== undefined) status = req.body.status;
    const updateStmt = db.prepare(
      "UPDATE tasks SET title = ?, description = ?, dueDate = ?, status = ? WHERE id = ?"
    );
    updateStmt.run(title, description, dueDate, status, req.params.id);
    const updatedStmt = db.prepare("SELECT * FROM tasks WHERE id = ?");
    const updated = updatedStmt.get(req.params.id);
    res.status(200).json(updated);
  });

  router.delete("/:id", (req: AuthedRequest, res) => {
    const existingStmt = db.prepare("SELECT id FROM tasks WHERE id = ? AND userId = ?");
    const existing = existingStmt.get(req.params.id, req.userId);
    if (!existing) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    const deleteStmt = db.prepare("DELETE FROM tasks WHERE id = ?");
    deleteStmt.run(req.params.id);
    res.status(204).send();
  });

  return router;
}
