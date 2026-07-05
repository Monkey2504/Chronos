// @ts-nocheck
import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

export default function Root({ children }: PropsWithChildren) {
  // One codebase, two sites — pick the head per EXPO_PUBLIC_PRODUCT at build time.
  const isChronos = process.env.EXPO_PUBLIC_PRODUCT === "chronos";
  const title = isChronos
    ? "Chronos — plus jamais la fin du mois"
    : "Cerbère — ton argent, scellé jusqu'au jour choisi";
  const description = isChronos
    ? "Chronos lisse tes rentrées : dépose une somme, elle se débloque un peu chaque jour ou chaque semaine. Sans intermédiaire, sans frais cachés."
    : "Cerbère met ton argent à l'abri jusqu'au jour que tu choisis. Coffres immuables, sans intermédiaire : personne ne peut les ouvrir avant la date.";
  const url = isChronos ? "https://chronos.vercel.app" : "https://cerbere.vercel.app";
  // Paint the first frame in the site's own world (no white flash before JS boots).
  // "Le Cadran" public landing is dark for both products → flat ink first paint
  // (matches cadran.bg / the source's #0C0D10).
  const bg = "#0C0D10";
  const siteName = isChronos ? "Chronos" : "Cerbère";
  const image = `${url}/og.png`;
  // Données structurées (schema.org) — aident Google ET les IA à comprendre la page.
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", name: "Cerbère & Chronos", url, logo: image },
      { "@type": "WebSite", name: siteName, url, inLanguage: "fr-FR", description },
      {
        "@type": "WebApplication",
        name: siteName,
        url,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web",
        inLanguage: "fr-FR",
        description,
        offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
      },
    ],
  };
  return (
    <html lang="fr" style={{ height: "100%" }}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta name="theme-color" content={bg} />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href={url} />

        {/* "Le Cadran" web font fidelity — match @expo-google-fonts families. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap"
          rel="stylesheet"
        />

        {/* Open Graph / social sharing */}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Cerbère & Chronos" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={url} />
        <meta property="og:image" content={image} />
        <meta property="og:locale" content="fr_FR" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content={image} />

        {/*
          Disable body scrolling on web to make ScrollView components work correctly.
          If you want to enable scrolling, remove `ScrollViewStyleReset` and
          set `overflow: auto` on the body style below.
        */}
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              body > div:first-child { position: fixed !important; top: 0; left: 0; right: 0; bottom: 0; }
              [role="tablist"] [role="tab"] * { overflow: visible !important; }
              [role="heading"], [role="heading"] * { overflow: visible !important; }
              /* Accessibilité — anneau de focus clavier visible (vert phosphorescent
                 du Cadran). On ne montre l'anneau qu'au focus clavier, jamais au clic. */
              *:focus { outline: none; }
              [role="button"]:focus-visible,
              [role="link"]:focus-visible,
              [role="radio"]:focus-visible,
              [role="tab"]:focus-visible,
              a:focus-visible, button:focus-visible,
              input:focus-visible, [tabindex]:focus-visible {
                outline: 2px solid #7FE9C3 !important;
                outline-offset: 2px !important;
                border-radius: 2px;
              }`}}
        />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              @media (prefers-reduced-motion: reduce) {
                *, *::before, *::after { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important; transition-duration: 0.001ms !important; }
              }
            `,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body
        style={{
          margin: 0,
          height: "100%",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          backgroundColor: bg,
        }}
      >
        {children}
      </body>
    </html>
  );
}
