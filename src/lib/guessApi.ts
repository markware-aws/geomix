const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

export type RoundCount = 5 | 10 | 20;

export interface GameSummary {
  id: string;
  roundCount: number;
  status: string;
  totalScore: number;
  totalDistanceMeters: number;
  displayName: string;
  currentRound: number;
  answeredRounds: number;
  completedAt: string | null;
}

export interface GameQuota {
  used: number;
  limit: number;
  remaining: number;
  resetsAt: string;
}

export interface StartGameResponse {
  game: GameSummary;
  quota: GameQuota;
}

export interface StreetViewRound {
  roundNumber: number;
  latitude: number;
  longitude: number;
  heading: number;
  pitch: number;
  panoId: string | null;
}

export interface GuessResult {
  roundNumber: number;
  distanceMeters: number;
  score: number;
  gameTotalScore: number;
  gameTotalDistanceMeters: number;
  actualLat: number;
  actualLng: number;
  guessLat: number;
  guessLng: number;
  labelEl: string | null;
  labelEn: string | null;
  isLastRound: boolean;
  gameCompleted: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  totalScore: number;
  totalDistanceMeters: number;
  roundCount: number;
  completedAt: string;
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  authToken?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export function getQuota(authToken: string) {
  return apiFetch<{ quota: GameQuota }>("/games/quota", {}, authToken);
}

export function startGame(roundCount: RoundCount, displayName: string, authToken: string) {
  return apiFetch<StartGameResponse>(
    "/games",
    {
      method: "POST",
      body: JSON.stringify({ roundCount, displayName }),
    },
    authToken,
  );
}

export function getGame(gameId: string, authToken: string) {
  return apiFetch<{ game: GameSummary }>(`/games/${gameId}`, {}, authToken);
}

export function getRoundStreetView(gameId: string, roundNumber: number, authToken: string) {
  return apiFetch<StreetViewRound>(
    `/games/${gameId}/rounds/${roundNumber}/streetview`,
    {},
    authToken,
  );
}

export function submitGuess(
  gameId: string,
  roundNumber: number,
  lat: number,
  lng: number,
  authToken: string,
) {
  return apiFetch<GuessResult>(
    `/games/${gameId}/rounds/${roundNumber}/guess`,
    {
      method: "POST",
      body: JSON.stringify({ lat, lng }),
    },
    authToken,
  );
}

export function getLeaderboard(roundCount: RoundCount, limit = 50) {
  return apiFetch<{ entries: LeaderboardEntry[] }>(
    `/leaderboard?roundCount=${roundCount}&limit=${limit}`,
  );
}
