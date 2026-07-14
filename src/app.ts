import express from "express";
import type { Db } from "./db.js";
import { authRouter } from "./routes/auth.js";
import { tasksRouter } from "./routes/tasks.js";

export function createApp(db: Db) {
  const app = express();
  app.use(express.json());
  app.use("/auth", authRouter(db));
  app.use("/tasks", tasksRouter(db));
  return app;
}
