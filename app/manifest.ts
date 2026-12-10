import type { MetadataRoute } from "next";

/** Lets the browser open Countdowns as its own app window (see scripts/start-app.ps1). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Countdowns",
    short_name: "Countdowns",
    description: "Live release countdowns for movies, shows and games.",
    start_url: "/",
    display: "standalone",
    background_color: "#0F1432",
    theme_color: "#0F1432",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
