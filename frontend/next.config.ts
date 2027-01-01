import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function config(phase: string): NextConfig {
  // `npm run dev` passes API calls to a backend running on port 8000. Rewrites
  // do not work with a static export, so the two configs are kept apart.
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    return {
      rewrites: async () => [
        {
          source: "/api/:path*",
          destination: "http://127.0.0.1:8000/api/:path*",
        },
      ],
    };
  }
  // Built to static files in out/, which the FastAPI backend serves.
  return {
    output: "export",
    // Emit page/index.html, which is what the backend's static file server expects.
    trailingSlash: true,
  };
}
