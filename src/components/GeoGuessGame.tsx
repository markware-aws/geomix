import { useCallback, useEffect, useRef, useState } from "react";
import L, { type Map as LeafletMap, type LayerGroup } from "leaflet";
import { useRouter } from "next/router";
import { useTranslation } from "react-i18next";
import "@/lib/i18n";
import {
  type RoundCount,
  type GameSummary,
  type GameQuota,
  type GuessResult,
  type LeaderboardEntry,
  type StreetViewRound,
  getQuota,
  startGame,
  getRoundStreetView,
  submitGuess,
  getLeaderboard,
} from "@/lib/guessApi";
import { canStartGame, formatQuotaRemaining } from "@/lib/guessQuota";
import { getStoredDisplayName, setStoredDisplayName } from "@/lib/guestSession";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabaseClient";
import StreetViewPanorama from "@/components/StreetViewPanorama";

type Phase = "setup" | "playing" | "roundResult" | "finished" | "leaderboard";

const GREECE_BOUNDS: L.LatLngBoundsExpression = [
  [34.5, 19.0],
  [41.8, 29.6],
];

const ROUND_OPTIONS: RoundCount[] = [5, 10, 20];

export default function GeoGuessGame() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const isEn = i18n.language === "en";

  const mapRef = useRef<LeafletMap | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<LayerGroup | null>(null);

  const [phase, setPhase] = useState<Phase>("setup");
  const [displayName, setDisplayName] = useState("");
  const [roundCount, setRoundCount] = useState<RoundCount>(5);
  const [game, setGame] = useState<GameSummary | null>(null);
  const [streetViewRound, setStreetViewRound] = useState<StreetViewRound | null>(null);
  const [quota, setQuota] = useState<GameQuota | null>(null);
  const [guess, setGuess] = useState<{ lat: number; lng: number } | null>(null);
  const [roundResult, setRoundResult] = useState<GuessResult | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const phaseRef = useRef<Phase>("setup");
  phaseRef.current = phase;

  useEffect(() => {
    setDisplayName(getStoredDisplayName());
  }, []);

  const refreshQuota = useCallback(async (token: string) => {
    try {
      const { quota: q } = await getQuota(token);
      setQuota(q);
    } catch {
      setQuota(null);
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      const token = data.session?.access_token ?? null;
      setAuthToken(token);
      if (token) refreshQuota(token);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const token = session?.access_token ?? null;
      setAuthToken(token);
      if (token) {
        await refreshQuota(token);
      } else {
        setQuota(null);
      }
    });

    return () => sub.subscription.unsubscribe();
  }, [refreshQuota]);

  const initMap = useCallback(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    if ((mapContainerRef.current as unknown as Record<string, unknown>)._leaflet_id) return;

    const map = L.map(mapContainerRef.current, {
      center: [39.0, 22.5],
      zoom: 6,
      zoomSnap: 0,
      minZoom: 5,
      maxZoom: 12,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
    }).addTo(map);

    map.fitBounds(GREECE_BOUNDS, { padding: [20, 20] });
    markersRef.current = L.layerGroup().addTo(map);

    map.on("click", (e) => {
      if (phaseRef.current !== "playing") return;
      setGuess({ lat: e.latlng.lat, lng: e.latlng.lng });
      markersRef.current?.clearLayers();
      L.circleMarker([e.latlng.lat, e.latlng.lng], {
        radius: 8,
        color: "#3b82f6",
        fillColor: "#3b82f6",
        fillOpacity: 0.9,
        weight: 2,
      }).addTo(markersRef.current!);
    });

    mapRef.current = map;
  }, []);

  useEffect(() => {
    if (phase === "playing" || phase === "roundResult") {
      initMap();
      setTimeout(() => mapRef.current?.invalidateSize(), 100);
    }
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markersRef.current = null;
      }
    };
  }, [phase, initMap]);

  const loadRound = async (gameId: string, roundNumber: number, token: string) => {
    const sv = await getRoundStreetView(gameId, roundNumber, token);
    setStreetViewRound(sv);
    setGuess(null);
    markersRef.current?.clearLayers();
  };

  const handleStart = async () => {
    if (!authToken) {
      setError(t("greeceGuess.auth_required"));
      return;
    }
    const name = displayName.trim();
    if (name.length < 2) {
      setError(t("greeceGuess.error_name"));
      return;
    }
    if (quota && !canStartGame(quota)) {
      setError(t("greeceGuess.quota_exhausted"));
      return;
    }
    setError(null);
    setLoading(true);
    try {
      setStoredDisplayName(name);
      const result = await startGame(roundCount, name, authToken);
      setGame(result.game);
      setQuota(result.quota);
      setPhase("playing");
      await loadRound(result.game.id, result.game.currentRound, authToken);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitGuess = async () => {
    if (!game || !guess || !authToken) return;
    setLoading(true);
    setError(null);
    try {
      const result = await submitGuess(
        game.id,
        game.currentRound,
        guess.lat,
        guess.lng,
        authToken,
      );
      setRoundResult(result);
      setGame((g) =>
        g
          ? {
              ...g,
              totalScore: result.gameTotalScore,
              totalDistanceMeters: result.gameTotalDistanceMeters,
              answeredRounds: result.roundNumber,
              currentRound: result.isLastRound ? g.roundCount : result.roundNumber + 1,
              status: result.gameCompleted ? "COMPLETED" : g.status,
              completedAt: result.gameCompleted ? new Date().toISOString() : null,
            }
          : g,
      );

      markersRef.current?.clearLayers();
      L.circleMarker([result.guessLat, result.guessLng], {
        radius: 8,
        color: "#3b82f6",
        fillColor: "#3b82f6",
        fillOpacity: 0.9,
        weight: 2,
      }).addTo(markersRef.current!);
      L.circleMarker([result.actualLat, result.actualLng], {
        radius: 8,
        color: "#22c55e",
        fillColor: "#22c55e",
        fillOpacity: 0.9,
        weight: 2,
      }).addTo(markersRef.current!);
      L.polyline(
        [
          [result.guessLat, result.guessLng],
          [result.actualLat, result.actualLng],
        ],
        { color: "#94a3b8", dashArray: "6 6", weight: 2 },
      ).addTo(markersRef.current!);

      setPhase("roundResult");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const handleNextRound = async () => {
    if (!game || !roundResult || !authToken) return;
    if (roundResult.gameCompleted) {
      setPhase("finished");
      return;
    }
    setRoundResult(null);
    setPhase("playing");
    await loadRound(game.id, game.currentRound, authToken);
  };

  const showLeaderboard = async () => {
    if (!game) return;
    setLoading(true);
    try {
      const { entries } = await getLeaderboard(game.roundCount as RoundCount);
      setLeaderboard(entries);
      setPhase("leaderboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const handleSignIn = async () => {
    const supabase = getSupabase();
    if (!supabase || !authEmail.trim()) return;
    setAuthMessage(null);
    const { error: signInError } = await supabase.auth.signInWithOtp({
      email: authEmail.trim(),
      options: { emailRedirectTo: window.location.href },
    });
    setAuthMessage(
      signInError ? signInError.message : t("greeceGuess.auth_sent"),
    );
  };

  const handleSignOut = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    await supabase.auth.signOut();
    setAuthToken(null);
    setQuota(null);
  };

  const resetGame = () => {
    setGame(null);
    setStreetViewRound(null);
    setGuess(null);
    setRoundResult(null);
    setLeaderboard([]);
    setPhase("setup");
    setError(null);
    if (authToken) refreshQuota(authToken);
  };

  const locationLabel = roundResult
    ? (isEn ? roundResult.labelEn : roundResult.labelEl) ??
      roundResult.labelEl ??
      ""
    : "";

  const quotaLine =
    quota && authToken
      ? formatQuotaRemaining(quota, isEn ? "en" : "el")
      : null;

  const canPlay = authToken && (!quota || canStartGame(quota));

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <header className="border-b border-slate-800 px-4 py-3 flex items-center justify-between shrink-0">
        <button
          onClick={() => router.push("/")}
          className="text-sm text-slate-400 hover:text-slate-200 transition-colors"
        >
          {t("greeceGuess.back_home")}
        </button>
        <h1 className="text-sm font-bold text-slate-200">
          {t("greeceGuess.title")} 🇬🇷
        </h1>
        {game && phase !== "setup" ? (
          <span className="text-xs text-emerald-400 font-semibold">
            {game.totalScore.toLocaleString()} pts
          </span>
        ) : (
          <span className="w-12" />
        )}
      </header>

      {error && (
        <div className="mx-4 mt-3 px-3 py-2 bg-red-950/50 border border-red-800 rounded-lg text-red-300 text-sm">
          {error}
        </div>
      )}

      {phase === "setup" && (
        <main className="flex-1 flex flex-col items-center justify-center px-6 py-12 max-w-md mx-auto w-full">
          <p className="text-slate-400 text-center mb-8 leading-relaxed">
            {t("greeceGuess.subtitle")}
          </p>

          {isSupabaseConfigured() ? (
            <div className="w-full mb-6 p-4 bg-slate-900/50 border border-slate-800 rounded-xl">
              {!authToken ? (
                <>
                  <p className="text-xs text-slate-400 mb-3">{t("greeceGuess.auth_required_hint")}</p>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="email@example.com"
                      className="flex-1 px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm"
                    />
                    <button
                      onClick={handleSignIn}
                      className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-xs font-semibold shrink-0"
                    >
                      {t("greeceGuess.sign_in")}
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-emerald-400">{t("greeceGuess.signed_in")}</p>
                  <button
                    onClick={handleSignOut}
                    className="text-xs text-slate-500 hover:text-slate-300"
                  >
                    {t("greeceGuess.sign_out")}
                  </button>
                </div>
              )}
              {authMessage && (
                <p className="text-xs text-slate-400 mt-2">{authMessage}</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-amber-400 mb-6 text-center">
              {t("greeceGuess.auth_not_configured")}
            </p>
          )}

          {quotaLine && (
            <p
              className={`text-xs text-center mb-6 ${
                canStartGame(quota!) ? "text-slate-400" : "text-amber-400"
              }`}
            >
              {quotaLine}
            </p>
          )}

          <label className="w-full mb-4">
            <span className="text-xs text-slate-500 uppercase tracking-wider">
              {t("greeceGuess.nickname")}
            </span>
            <input
              type="text"
              maxLength={32}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              disabled={!authToken}
              className="mt-1 w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
              placeholder={t("greeceGuess.nickname_placeholder")}
            />
          </label>

          <div className="w-full mb-8">
            <span className="text-xs text-slate-500 uppercase tracking-wider">
              {t("greeceGuess.rounds")}
            </span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {ROUND_OPTIONS.map((n) => (
                <button
                  key={n}
                  onClick={() => setRoundCount(n)}
                  disabled={!authToken}
                  className={`py-3 rounded-xl font-bold text-sm transition-colors disabled:opacity-40 ${
                    roundCount === n
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-900 border border-slate-700 text-slate-400 hover:border-slate-500"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleStart}
            disabled={loading || !canPlay}
            className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl font-bold text-lg transition-colors"
          >
            {loading ? t("greeceGuess.loading") : t("greeceGuess.start")}
          </button>
        </main>
      )}

      {(phase === "playing" || phase === "roundResult") && game && (
        <main className="flex-1 flex flex-col lg:flex-row min-h-0">
          <div className="lg:w-1/2 h-48 lg:h-auto shrink-0 lg:shrink bg-slate-900 relative">
            {streetViewRound ? (
              <StreetViewPanorama round={streetViewRound} className="absolute inset-0" />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-slate-500">
                {t("greeceGuess.loading_streetview")}
              </div>
            )}
            <div className="absolute top-3 left-3 px-3 py-1 bg-black/60 rounded-full text-xs font-semibold z-10">
              {t("greeceGuess.round")} {game.currentRound} / {game.roundCount}
            </div>
          </div>

          <div className="flex-1 flex flex-col min-h-0">
            <div ref={mapContainerRef} className="flex-1 min-h-[240px] z-0" />

            <div className="p-4 border-t border-slate-800 shrink-0">
              {phase === "playing" && (
                <>
                  <p className="text-xs text-slate-500 mb-3 text-center">
                    {t("greeceGuess.click_map")}
                  </p>
                  <button
                    onClick={handleSubmitGuess}
                    disabled={!guess || loading}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 rounded-xl font-bold transition-colors"
                  >
                    {t("greeceGuess.submit_guess")}
                  </button>
                </>
              )}

              {phase === "roundResult" && roundResult && (
                <div className="space-y-3">
                  {locationLabel && (
                    <p className="text-center text-slate-300 font-semibold">{locationLabel}</p>
                  )}
                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="bg-slate-900 rounded-xl p-3">
                      <div className="text-xs text-slate-500">{t("greeceGuess.distance")}</div>
                      <div className="text-lg font-bold text-slate-200">
                        {(roundResult.distanceMeters / 1000).toFixed(1)} km
                      </div>
                    </div>
                    <div className="bg-slate-900 rounded-xl p-3">
                      <div className="text-xs text-slate-500">{t("greeceGuess.round_score")}</div>
                      <div className="text-lg font-bold text-emerald-400">
                        +{roundResult.score.toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={handleNextRound}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold transition-colors"
                  >
                    {roundResult.gameCompleted
                      ? t("greeceGuess.see_results")
                      : t("greeceGuess.next_round")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </main>
      )}

      {phase === "finished" && game && (
        <main className="flex-1 flex flex-col items-center justify-center px-6 py-12 max-w-md mx-auto w-full text-center">
          <div className="text-5xl mb-4">🎯</div>
          <h2 className="text-2xl font-extrabold mb-2">{t("greeceGuess.game_over")}</h2>
          <p className="text-4xl font-extrabold text-emerald-400 mb-2">
            {game.totalScore.toLocaleString()}
          </p>
          <p className="text-slate-500 text-sm mb-8">
            {(game.totalDistanceMeters / 1000).toFixed(1)} km {t("greeceGuess.total_distance")}
          </p>
          <div className="flex flex-col gap-3 w-full">
            <button
              onClick={showLeaderboard}
              className="w-full py-3 bg-slate-800 hover:bg-slate-700 rounded-xl font-semibold transition-colors"
            >
              {t("greeceGuess.leaderboard")}
            </button>
            <button
              onClick={resetGame}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold transition-colors"
            >
              {t("greeceGuess.play_again")}
            </button>
          </div>
        </main>
      )}

      {phase === "leaderboard" && (
        <main className="flex-1 px-4 py-8 max-w-lg mx-auto w-full">
          <h2 className="text-xl font-bold mb-1 text-center">
            {t("greeceGuess.leaderboard")} ({roundCount})
          </h2>
          <p className="text-xs text-slate-500 text-center mb-6">
            {t("greeceGuess.leaderboard_hint")}
          </p>
          <ol className="space-y-2">
            {leaderboard.map((entry) => (
              <li
                key={`${entry.rank}-${entry.displayName}-${entry.completedAt}`}
                className="flex items-center gap-3 px-4 py-3 bg-slate-900 border border-slate-800 rounded-xl"
              >
                <span className="text-lg font-extrabold text-slate-500 w-8">
                  #{entry.rank}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-slate-200 truncate">
                    {entry.displayName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {(entry.totalDistanceMeters / 1000).toFixed(1)} km
                  </div>
                </div>
                <span className="font-bold text-emerald-400">
                  {entry.totalScore.toLocaleString()}
                </span>
              </li>
            ))}
            {leaderboard.length === 0 && (
              <p className="text-center text-slate-500 py-8">{t("greeceGuess.no_scores")}</p>
            )}
          </ol>
          <button
            onClick={resetGame}
            className="mt-8 w-full py-3 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold transition-colors"
          >
            {t("greeceGuess.play_again")}
          </button>
        </main>
      )}
    </div>
  );
}
