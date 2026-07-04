import type { NextFunction, Request, Response } from "express";
import { createClient } from "@supabase/supabase-js";
import type { AuthUser } from "../domain/types";
import { env } from "../config/env";

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
    }
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    next();
    return;
  }

  const token = header.slice(7);
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    next();
    return;
  }

  try {
    const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey);
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) {
      next();
      return;
    }
    req.authUser = {
      supabaseId: data.user.id,
      email: data.user.email,
    };
  } catch {
    // Invalid token — treat as guest
  }
  next();
}

export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.authUser) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  next();
}
