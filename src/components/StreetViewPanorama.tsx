import { useEffect, useRef, useState } from "react";
import { Loader } from "@googlemaps/js-api-loader";
import type { StreetViewRound } from "@/lib/guessApi";

const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

let loaderPromise: Promise<typeof google> | null = null;

function loadGoogleMaps(): Promise<typeof google> {
  if (!apiKey) {
    return Promise.reject(new Error("Missing NEXT_PUBLIC_GOOGLE_MAPS_API_KEY"));
  }
  if (!loaderPromise) {
    const loader = new Loader({ apiKey, version: "weekly" });
    loaderPromise = loader.load();
  }
  return loaderPromise;
}

interface StreetViewPanoramaProps {
  round: StreetViewRound;
  className?: string;
}

export default function StreetViewPanorama({ round, className }: StreetViewPanoramaProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    loadGoogleMaps()
      .then((google) => {
        if (cancelled || !containerRef.current) return;

        const opts: google.maps.StreetViewPanoramaOptions = {
          pov: { heading: round.heading, pitch: round.pitch },
          addressControl: false,
          linksControl: false,
          clickToGo: false,
          enableCloseButton: false,
          fullscreenControl: false,
          motionTracking: false,
          motionTrackingControl: false,
          showRoadLabels: false,
          zoomControl: true,
          panControl: true,
        };

        if (round.panoId) {
          opts.pano = round.panoId;
        } else {
          opts.position = { lat: round.latitude, lng: round.longitude };
        }

        new google.maps.StreetViewPanorama(containerRef.current, opts);
        setLoading(false);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [round.latitude, round.longitude, round.heading, round.pitch, round.panoId]);

  return (
    <div className={`relative w-full h-full ${className ?? ""}`}>
      <div ref={containerRef} className="absolute inset-0" />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900 text-slate-500 text-sm">
          …
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900 text-red-400 text-sm px-4 text-center">
          {error}
        </div>
      )}
    </div>
  );
}
