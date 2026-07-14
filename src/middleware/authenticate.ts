import type { Request, Response, NextFunction } from "express";
import { verifyToken } from "../auth.js";

export interface AuthedRequest extends Request {
  userId?: number;
}

export function authenticate(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ error: "missing_token" });
    return;
  }
  try {
    const payload = verifyToken(header.slice("Bearer ".length));
    req.userId = payload.userId;
    next();
  } catch {
    res.status(401).json({ error: "invalid_token" });
  }
}
