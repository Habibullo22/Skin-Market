import type { Request, Response, NextFunction } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const COOKIE_NAME = "skinoz_uid";

const ADJ = [
  "Lucky", "Toxic", "Frosty", "Phantom", "Crimson", "Neon", "Silent", "Rogue",
  "Cyber", "Shadow", "Iron", "Ghost", "Velvet", "Atomic", "Wicked", "Glitch",
  "Mythic", "Echo", "Solar", "Lunar", "Cosmic", "Vortex", "Hyper", "Brave",
];
const NOUN = [
  "Wolf", "Falcon", "Reaper", "Specter", "Tiger", "Viper", "Hunter", "Pilot",
  "Knight", "Ronin", "Sniper", "Phoenix", "Dragon", "Shark", "Panther", "Drifter",
];

function randomUsername() {
  const a = ADJ[Math.floor(Math.random() * ADJ.length)];
  const n = NOUN[Math.floor(Math.random() * NOUN.length)];
  const num = Math.floor(Math.random() * 9999);
  return `${a}${n}${num}`;
}

function avatarFor(seed: string) {
  return `https://api.dicebear.com/9.x/bottts-neutral/svg?seed=${encodeURIComponent(seed)}`;
}

declare module "express-serve-static-core" {
  interface Request {
    userId: string;
  }
}

export async function ensureUser(req: Request, res: Response, next: NextFunction) {
  try {
    let uid = req.cookies?.[COOKIE_NAME] as string | undefined;
    if (uid) {
      const existing = await db.select().from(usersTable).where(eq(usersTable.id, uid)).limit(1);
      if (existing.length > 0) {
        req.userId = uid;
        return next();
      }
    }
    const username = randomUsername();
    const [created] = await db
      .insert(usersTable)
      .values({
        username,
        avatar: avatarFor(username),
        balance: 5000,
        totalWinnings: 0,
        isBot: false,
      })
      .returning();
    res.cookie(COOKIE_NAME, created.id, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24 * 365,
    });
    req.userId = created.id;
    next();
  } catch (err) {
    next(err);
  }
}

export function avatarForSeed(seed: string) {
  return avatarFor(seed);
}
