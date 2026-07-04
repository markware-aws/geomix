import { Router } from "express";
import { z } from "zod";
import { authService } from "../container";
import { asyncHandler } from "../middleware/asyncHandler";
import { requireAuth } from "../middleware/validateAuth";

const router = Router();

router.post(
  "/link-guest",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        guestSessionId: z.string(),
        displayName: z.string().min(2).max(32).optional(),
      })
      .parse(req.body);

    const displayName =
      body.displayName?.trim() ||
      req.authUser!.email?.split("@")[0] ||
      "Player";

    const result = await authService.linkGuestToUser(
      body.guestSessionId,
      req.authUser!.supabaseId,
      displayName,
    );
    res.json(result);
  }),
);

export default router;
