import Head from "next/head";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { loadGeoJSON, loadQuestions, shuffleArray } from "@/lib/loadData";
import type { QuizData, RegionProperties } from "@/lib/loadData";

const MapQuiz = dynamic(() => import("@/components/MapQuiz"), { ssr: false });

export default function NomoiQuizPage() {
  const [geojson, setGeojson] = useState<GeoJSON.FeatureCollection<GeoJSON.Geometry, RegionProperties> | null>(null);
  const [quizData, setQuizData] = useState<QuizData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      loadGeoJSON("greece-nomoi.geojson"),
      loadQuestions("questions-nomoi.json"),
    ])
      .then(([geo, quiz]) => {
        setGeojson(geo);
        setQuizData({ ...quiz, questions: shuffleArray(quiz.questions) });
      })
      .catch((e) => setError(String(e)));
  }, []);

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-950 text-red-400 text-sm">
        Σφάλμα φόρτωσης: {error}
      </div>
    );
  }

  if (!geojson || !quizData) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-950 text-slate-400">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-violet-400 mx-auto mb-3" />
          <p className="text-sm">Φόρτωση νομών…</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Νομοί Ελλάδας - Κουίζ Γεωγραφίας | GeoMix</title>
        <meta name="description" content="Βρες τους νομούς της Ελλάδας στον χάρτη. Δοκιμασία για προχωρημένους με δεκάδες νομούς από τη Θράκη ως την Κρήτη." />
        <meta name="keywords" content="νομοί ελλάδας, κουίζ νομών, γεωγραφία ελλάδας, νομός, εκπαιδευτικό παιχνίδι, διαδραστικός χάρτης" />
        <meta property="og:title" content="Νομοί Ελλάδας - Κουίζ Γεωγραφίας | GeoMix" />
        <meta property="og:description" content="Βρες τους νομούς της Ελλάδας στον χάρτη. Δοκιμασία για προχωρημένους." />
        <meta property="og:type" content="website" />
        <meta property="og:locale" content="el_GR" />
        <link rel="canonical" href="https://geomix.gr/quiz/nomoi" />
      </Head>
      <MapQuiz
        geojson={geojson}
        questions={quizData.questions}
        title="GeoMix - Νομοί"
        accentColor="violet"
      />
    </>
  );
}
