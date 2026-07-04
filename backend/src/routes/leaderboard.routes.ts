import { Router } from "express";
import { z } from "zod";
import { leaderboardService } from "../container";
import { roundCountSchema } from "../domain/types";
import { asyncHandler } from "../middleware/asyncHandler";

const router = Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = z
      .object({
        roundCount: roundCountSchema,
        limit: z.coerce.number().min(1).max(100).optional().default(50),
      })
      .parse(req.query);

    const entries = await leaderboardService.getLeaderboard(
      query.roundCount,
      query.limit,
    );
    res.json({ entries });
  }),
);

export default router;
