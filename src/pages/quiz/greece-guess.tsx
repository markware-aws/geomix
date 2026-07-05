import Head from "next/head";
import dynamic from "next/dynamic";

const GeoGuessGame = dynamic(() => import("@/components/GeoGuessGame"), { ssr: false });

export default function GreeceGuessPage() {
  return (
    <>
      <Head>
        <title>GeoGuessr Ελλάδας - Κουίζ Γεωγραφίας | GeoMix</title>
        <meta
          name="description"
          content="Μάντεψε πού βρίσκεται κάθε φωτογραφία στην Ελλάδα. Παίξε με 5, 10 ή 20 γύρους και ανέβα στο leaderboard!"
        />
        <meta
          name="keywords"
          content="geoguessr ελλάδα, κουίζ γεωγραφίας, ελλάδα, φωτογραφίες, χάρτης, leaderboard, εκπαιδευτικό παιχνίδι"
        />
        <meta property="og:title" content="GeoGuessr Ελλάδας - Κουίζ Γεωγραφίας | GeoMix" />
        <meta
          property="og:description"
          content="Μάντεψε πού βρίσκεται κάθε φωτογραφία στην Ελλάδα. Διαδραστικό παιχνίδι γεωγραφίας με leaderboard."
        />
        <meta property="og:type" content="website" />
        <meta property="og:locale" content="el_GR" />
        <link rel="canonical" href="https://geomix.gr/quiz/greece-guess" />
      </Head>
      <GeoGuessGame />
    </>
  );
}
