import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";
import type { Request, Response, NextFunction } from "express";
import { createGamesRouter } from "../routes/games.routes";
import type { GameService } from "../services/GameService";

function testAuthMiddleware(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header === "Bearer test-token") {
    req.authUser = { supabaseId: "sb-test", email: "player@test.com" };
  }
  next();
}

function createTestApp(gameService: Partial<GameService>) {
  const app = express();
  app.use(express.json());
  app.use(testAuthMiddleware);
  app.use("/api/v1/games", createGamesRouter(gameService as GameService));
  return app;
}

describe("games routes", () => {
  const mockService: Partial<GameService> = {
    getQuota: vi.fn(),
    startGame: vi.fn(),
    getRoundStreetView: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /quota returns 401 without auth", async () => {
    const app = createTestApp(mockService);
    const res = await request(app).get("/api/v1/games/quota");
    expect(res.status).toBe(401);
  });

  it("GET /quota returns quota for authenticated user", async () => {
    const quota = { used: 1, limit: 3, remaining: 2, resetsAt: "2026-05-01T00:00:00.000Z" };
    mockService.getQuota = vi.fn().mockResolvedValue(quota);

    const app = createTestApp(mockService);
    const res = await request(app)
      .get("/api/v1/games/quota")
      .set("Authorization", "Bearer test-token");

    expect(res.status).toBe(200);
    expect(res.body.quota).toEqual(quota);
  });

  it("POST / returns 401 without auth", async () => {
    const app = createTestApp(mockService);
    const res = await request(app)
      .post("/api/v1/games")
      .send({ roundCount: 5, displayName: "TestPlayer" });
    expect(res.status).toBe(401);
  });

  it("POST / starts game when authenticated", async () => {
    mockService.startGame = vi.fn().mockResolvedValue({
      game: { id: "g1", roundCount: 5, currentRound: 1 },
      quota: { used: 1, limit: 3, remaining: 2, resetsAt: "2026-05-01T00:00:00.000Z" },
    });

    const app = createTestApp(mockService);
    const res = await request(app)
      .post("/api/v1/games")
      .set("Authorization", "Bearer test-token")
      .send({ roundCount: 5, displayName: "TestPlayer" });

    expect(res.status).toBe(201);
    expect(res.body.game.id).toBe("g1");
    expect(mockService.startGame).toHaveBeenCalledWith(
      expect.objectContaining({
        roundCount: 5,
        displayName: "TestPlayer",
        authUser: { supabaseId: "sb-test", email: "player@test.com" },
      }),
    );
  });

  it("GET /:id/rounds/:n/streetview returns street view config", async () => {
    mockService.getRoundStreetView = vi.fn().mockResolvedValue({
      roundNumber: 1,
      latitude: 37.97,
      longitude: 23.72,
      heading: 90,
      pitch: 0,
      panoId: null,
    });

    const app = createTestApp(mockService);
    const res = await request(app)
      .get("/api/v1/games/g1/rounds/1/streetview")
      .set("Authorization", "Bearer test-token");

    expect(res.status).toBe(200);
    expect(res.body.latitude).toBe(37.97);
  });
});
