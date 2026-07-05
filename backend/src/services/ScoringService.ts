export class ScoringService {
  /** GeoGuessr-style exponential decay: 5000 pts at 0m, ~0 beyond ~15km */
  scoreFromDistanceMeters(distanceMeters: number): number {
    const score = Math.round(5000 * Math.exp(-distanceMeters / 2000));
    return Math.max(0, Math.min(5000, score));
  }
}
