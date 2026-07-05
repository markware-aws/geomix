import { Router } from "express";
import { z } from "zod";
import type { GameService } from "../services/GameService";
import { roundCountSchema } from "../domain/types";
import { asyncHandler } from "../middleware/asyncHandler";
import { requireAuth } from "../middleware/validateAuth";

function paramId(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

const startGameSchema = z.object({
  roundCount: roundCountSchema,
  displayName: z.string().min(2).max(32),
});

const guessSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export function createGamesRouter(gameService: GameService): Router {
  const router = Router();

  router.get(
    "/quota",
    requireAuth,
    asyncHandler(async (req, res) => {
      const quota = await gameService.getQuota(req.authUser!);
      res.json({ quota });
    }),
  );

  router.post(
    "/",
    requireAuth,
    asyncHandler(async (req, res) => {
      const body = startGameSchema.parse(req.body);
      const result = await gameService.startGame({
        roundCount: body.roundCount,
        displayName: body.displayName,
        authUser: req.authUser!,
      });
      res.status(201).json(result);
    }),
  );

  router.get(
    "/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
      const game = await gameService.getGame(paramId(req.params.id), req.authUser!);
      res.json({ game });
    }),
  );

  router.get(
    "/:id/rounds/:roundNumber/streetview",
    requireAuth,
    asyncHandler(async (req, res) => {
      const roundNumber = parseInt(paramId(req.params.roundNumber), 10);
      const streetView = await gameService.getRoundStreetView(
        paramId(req.params.id),
        roundNumber,
        req.authUser!,
      );
      res.json(streetView);
    }),
  );

  router.post(
    "/:id/rounds/:roundNumber/guess",
    requireAuth,
    asyncHandler(async (req, res) => {
      const roundNumber = parseInt(paramId(req.params.roundNumber), 10);
      const body = guessSchema.parse(req.body);
      const result = await gameService.submitGuess(
        paramId(req.params.id),
        roundNumber,
        body.lat,
        body.lng,
        req.authUser!,
      );
      res.json(result);
    }),
  );

  return router;
}
