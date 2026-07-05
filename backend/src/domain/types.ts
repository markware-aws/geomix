import { z } from "zod";

export const ROUND_COUNTS = [5, 10, 20] as const;
export type RoundCount = (typeof ROUND_COUNTS)[number];

export const roundCountSchema = z.union([
  z.literal(5),
  z.literal(10),
  z.literal(20),
]);

export interface AuthUser {
  supabaseId: string;
  email?: string;
}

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
