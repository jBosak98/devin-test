import { Router } from "express";
import type { Db } from "../db.js";
import { authenticate, type AuthedRequest } from "../middleware/authenticate.js";

interface TaskFields {
  title: unknown;
  description: unknown;
  dueDate: unknown;
  status: unknown;
}

interface CreateTaskInput {
  title: string;
  description: unknown;
  dueDate: unknown;
}

function parsePositiveNumber(value: unknown, fallback: number): number {
  if (value === undefined) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isNaN(parsed) || parsed < 1 ? fallback : parsed;
}

function parseCreateTaskInput(body: unknown): CreateTaskInput | undefined {
  if (!body || typeof body !== "object") {
    return undefined;
  }

  const input = body as Partial<TaskFields>;
  if (
    !input.title ||
    typeof input.title !== "string" ||
    input.title.length === 0
  ) {
    return undefined;
  }

  return {
    title: input.title,
    description: input.description ?? null,
    dueDate: input.dueDate ?? null,
  };
}

function mergeTaskFields(existing: TaskFields, body: unknown): TaskFields {
  const changes =
    body && typeof body === "object" ? (body as Partial<TaskFields>) : {};

  return {
    title: changes.title !== undefined ? changes.title : existing.title,
    description:
      changes.description !== undefined
        ? changes.description
        : existing.description,
    dueDate: changes.dueDate !== undefined ? changes.dueDate : existing.dueDate,
    status: changes.status !== undefined ? changes.status : existing.status,
  };
}

function createTask(db: Db, userId: number | undefined, input: CreateTaskInput) {
  const info = db
    .prepare(
      "INSERT INTO tasks (userId, title, description, dueDate, status) VALUES (?, ?, ?, ?, 'pending')"
    )
    .run(userId, input.title, input.description, input.dueDate);

  return db.prepare("SELECT * FROM tasks WHERE id = ?").get(info.lastInsertRowid);
}

function listTasks(
  db: Db,
  userId: number | undefined,
  pageSize: number,
  offset: number
) {
  return db
    .prepare("SELECT * FROM tasks WHERE userId = ? ORDER BY id LIMIT ? OFFSET ?")
    .all(userId, pageSize, offset);
}

function countTasks(db: Db, userId: number | undefined): number {
  const row = db
    .prepare("SELECT COUNT(*) as total FROM tasks WHERE userId = ?")
    .get(userId) as { total: number };

  return row.total;
}

function findTaskForUser(
  db: Db,
  taskId: string,
  userId: number | undefined
): TaskFields | undefined {
  return db
    .prepare("SELECT * FROM tasks WHERE id = ? AND userId = ?")
    .get(taskId, userId) as TaskFields | undefined;
}

function updateTask(db: Db, taskId: string, fields: TaskFields) {
  db.prepare(
    "UPDATE tasks SET title = ?, description = ?, dueDate = ?, status = ? WHERE id = ?"
  ).run(
    fields.title,
    fields.description,
    fields.dueDate,
    fields.status,
    taskId
  );

  return db.prepare("SELECT * FROM tasks WHERE id = ?").get(taskId);
}

function taskExistsForUser(
  db: Db,
  taskId: string,
  userId: number | undefined
): boolean {
  return Boolean(
    db
      .prepare("SELECT id FROM tasks WHERE id = ? AND userId = ?")
      .get(taskId, userId)
  );
}

function deleteTask(db: Db, taskId: string): void {
  db.prepare("DELETE FROM tasks WHERE id = ?").run(taskId);
}

export function tasksRouter(db: Db): Router {
  const router = Router();
  router.use(authenticate);

  router.post("/", (req: AuthedRequest, res) => {
    const input = parseCreateTaskInput(req.body);
    if (!input) {
      res.status(400).json({ error: "title_required" });
      return;
    }

    const task = createTask(db, req.userId, input);
    res.status(201).json(task);
  });

  router.get("/", (req: AuthedRequest, res) => {
    const page = parsePositiveNumber(req.query.page, 1);
    const pageSize = parsePositiveNumber(req.query.pageSize, 10);
    const offset = (page - 1) * pageSize;
    const items = listTasks(db, req.userId, pageSize, offset);
    const total = countTasks(db, req.userId);

    res.status(200).json({ items, total, page, pageSize });
  });

  router.get("/:id", (req: AuthedRequest, res) => {
    const task = findTaskForUser(db, req.params.id, req.userId);
    if (!task) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    res.status(200).json(task);
  });

  router.patch("/:id", (req: AuthedRequest, res) => {
    const existing = findTaskForUser(db, req.params.id, req.userId);
    if (!existing) {
      res.status(404).json({ error: "not_found" });
      return;
    }

    const fields = mergeTaskFields(existing, req.body);
    const updated = updateTask(db, req.params.id, fields);
    res.status(200).json(updated);
  });

  router.delete("/:id", (req: AuthedRequest, res) => {
    if (!taskExistsForUser(db, req.params.id, req.userId)) {
      res.status(404).json({ error: "not_found" });
      return;
    }

    deleteTask(db, req.params.id);
    res.status(204).send();
  });

  return router;
}
