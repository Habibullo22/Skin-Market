import type { Request, Response, NextFunction } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export const COOKIE_NAME = "skinoz_sid";
export const COOKIE_MAX_AGE = 1000 * 60 * 60 * 24 * 30;

export function avatarForSeed(seed: string) {
  return `https://api.dicebear.com/9.x/bottts-neutral/svg?seed=${encodeURIComponent(seed)}`;
}

declare module "express-serve-static-core" {
  interface Request {
    userId: string;
    isAdmin: boolean;
  }
}

export function setSessionCookie(res: Response, userId: string) {
  res.cookie(COOKIE_NAME, userId, {
    httpOnly: true,
    sameSite: "lax",
    signed: true,
    maxAge: COOKIE_MAX_AGE,
    path: "/",
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(COOKIE_NAME, { path: "/" });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const uid = req.signedCookies?.[COOKIE_NAME] as string | undefined;
    if (!uid) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, uid)).limit(1);
    if (!u) {
      res.clearCookie(COOKIE_NAME, { path: "/" });
      res.status(401).json({ error: "Session expired" });
      return;
    }
    if (u.isBanned) {
      res.status(403).json({ error: "Account banned" });
      return;
    }
    req.userId = u.id;
    req.isAdmin = u.isAdmin;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.isAdmin) {
    res.status(403).json({ error: "Admin access required" });
    return;
  }
  next();
}
