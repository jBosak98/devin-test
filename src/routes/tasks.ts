import { Router } from "express";
import type { Db } from "../db.js";
import { authenticate, type AuthedRequest } from "../middleware/authenticate.js";

interface CreateTaskBody {
  title?: unknown;
  description?: unknown;
  dueDate?: unknown;
}

interface UpdateTaskBody {
  title?: unknown;
  description?: unknown;
  dueDate?: unknown;
  status?: unknown;
}

// --- validation / parsing helpers ---

function isValidTitle(title: unknown): title is string {
  return typeof title === "string" && title.length > 0;
}

function nullableField(value: unknown): unknown {
  return value === undefined || value === null ? null : value;
}

function parsePositiveInt(value: unknown, fallback: number): number {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  return isNaN(parsed) || parsed < 1 ? fallback : parsed;
}

// --- data access helpers ---

function insertTask(
  db: Db,
  userId: number | undefined,
  title: string,
  description: unknown,
  dueDate: unknown
) {
  return db
    .prepare("INSERT INTO tasks (userId, title, description, dueDate, status) VALUES (?, ?, ?, ?, 'pending')")
    .run(userId, title, description, dueDate);
}

function getTaskById(db: Db, id: number | bigint | string) {
  return db.prepare("SELECT * FROM tasks WHERE id = ?").get(id);
}

function getTaskForUser(db: Db, id: string, userId: number | undefined) {
  return db.prepare("SELECT * FROM tasks WHERE id = ? AND userId = ?").get(id, userId);
}

function listTasksForUser(db: Db, userId: number | undefined, pageSize: number, offset: number) {
  return db
    .prepare("SELECT * FROM tasks WHERE userId = ? ORDER BY id LIMIT ? OFFSET ?")
    .all(userId, pageSize, offset);
}

function countTasksForUser(db: Db, userId: number | undefined): number {
  const row = db.prepare("SELECT COUNT(*) as total FROM tasks WHERE userId = ?").get(userId) as {
    total: number;
  };
  return row.total;
}

function updateTask(
  db: Db,
  id: string,
  title: unknown,
  description: unknown,
  dueDate: unknown,
  status: unknown
) {
  db.prepare("UPDATE tasks SET title = ?, description = ?, dueDate = ?, status = ? WHERE id = ?").run(
    title,
    description,
    dueDate,
    status,
    id
  );
}

function deleteTaskById(db: Db, id: string) {
  db.prepare("DELETE FROM tasks WHERE id = ?").run(id);
}

export function tasksRouter(db: Db): Router {
  const router = Router();
  router.use(authenticate);

  router.post("/", (req: AuthedRequest, res) => {
    const body = (req.body ?? {}) as CreateTaskBody;
    if (!isValidTitle(body.title)) {
      res.status(400).json({ error: "title_required" });
      return;
    }

    const description = nullableField(body.description);
    const dueDate = nullableField(body.dueDate);

    const info = insertTask(db, req.userId, body.title, description, dueDate);
    const task = getTaskById(db, info.lastInsertRowid);
    res.status(201).json(task);
  });

  router.get("/", (req: AuthedRequest, res) => {
    const page = parsePositiveInt(req.query.page, 1);
    const pageSize = parsePositiveInt(req.query.pageSize, 10);
    const offset = (page - 1) * pageSize;

    const items = listTasksForUser(db, req.userId, pageSize, offset);
    const total = countTasksForUser(db, req.userId);

    res.status(200).json({ items, total, page, pageSize });
  });

  router.get("/:id", (req: AuthedRequest, res) => {
    const task = getTaskForUser(db, req.params.id, req.userId);
    if (!task) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    res.status(200).json(task);
  });

  router.patch("/:id", (req: AuthedRequest, res) => {
    const existing = getTaskForUser(db, req.params.id, req.userId) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: "not_found" });
      return;
    }

    const body = (req.body ?? {}) as UpdateTaskBody;
    const title = body.title !== undefined ? body.title : existing.title;
    const description = body.description !== undefined ? body.description : existing.description;
    const dueDate = body.dueDate !== undefined ? body.dueDate : existing.dueDate;
    const status = body.status !== undefined ? body.status : existing.status;

    updateTask(db, req.params.id, title, description, dueDate, status);
    const updated = getTaskById(db, req.params.id);
    res.status(200).json(updated);
  });

  router.delete("/:id", (req: AuthedRequest, res) => {
    const existing = getTaskForUser(db, req.params.id, req.userId);
    if (!existing) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    deleteTaskById(db, req.params.id);
    res.status(204).send();
  });

  return router;
}
