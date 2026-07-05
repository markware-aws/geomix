/** Monthly game starts allowed per authenticated user (resets 1st of month, Europe/Athens). */
export const MONTHLY_GAME_LIMIT = 3;

export const QUOTA_TIMEZONE = "Europe/Athens";

/** Start of current calendar month in QUOTA_TIMEZONE, as UTC Date for DB comparison. */
export function startOfCurrentMonthUtc(now = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: QUOTA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === "year")!.value);
  const month = Number(parts.find((p) => p.type === "month")!.value);

  // Midnight on the 1st in Athens - approximate via offset lookup
  const probe = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0));
  const athensNoon = new Intl.DateTimeFormat("en-US", {
    timeZone: QUOTA_TIMEZONE,
    hour: "numeric",
    hour12: false,
  }).format(probe);
  const utcHour = probe.getUTCHours();
  const offsetHours = Number(athensNoon) - utcHour;

  return new Date(Date.UTC(year, month - 1, 1, -offsetHours, 0, 0));
}

/** First instant of next month in QUOTA_TIMEZONE (for UI "resets at"). */
export function startOfNextMonthUtc(now = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: QUOTA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);

  let year = Number(parts.find((p) => p.type === "year")!.value);
  let month = Number(parts.find((p) => p.type === "month")!.value) + 1;
  if (month > 12) {
    month = 1;
    year += 1;
  }

  const probe = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0));
  const athensNoon = new Intl.DateTimeFormat("en-US", {
    timeZone: QUOTA_TIMEZONE,
    hour: "numeric",
    hour12: false,
  }).format(probe);
  const offsetHours = Number(athensNoon) - probe.getUTCHours();

  return new Date(Date.UTC(year, month - 1, 1, -offsetHours, 0, 0));
}
