import type { GameQuota } from "./guessApi";

/** Whether the user can start another game this month. */
export function canStartGame(quota: GameQuota): boolean {
  return quota.remaining > 0;
}

/** Human-readable quota line for the setup screen. */
export function formatQuotaRemaining(quota: GameQuota, locale: "el" | "en" = "el"): string {
  const date = new Date(quota.resetsAt);
  const resetLabel = date.toLocaleDateString(locale === "el" ? "el-GR" : "en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Athens",
  });

  if (locale === "el") {
    return `${quota.remaining} από ${quota.limit} παιχνίδια αυτόν τον μήνα · επαναφορά ${resetLabel}`;
  }
  return `${quota.remaining} of ${quota.limit} games left this month · resets ${resetLabel}`;
}
