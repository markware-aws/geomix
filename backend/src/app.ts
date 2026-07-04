import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import { optionalAuth } from "./middleware/validateAuth";
import { createGamesRouter } from "./routes/games.routes";
import leaderboardRouter from "./routes/leaderboard.routes";
import authRouter from "./routes/auth.routes";
import { gameService } from "./container";
import type { Services } from "./container";

export function createApp(services?: Partial<Services>) {
  const gs = services?.gameService ?? gameService;
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    }),
  );
  app.use(express.json());

  app.get("/api/v1/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/api/v1", optionalAuth);
  app.use("/api/v1/games", createGamesRouter(gs));
  app.use("/api/v1/leaderboard", leaderboardRouter);
  app.use("/api/v1/auth", authRouter);

  app.use(errorHandler);
  return app;
}

export const app = createApp();
