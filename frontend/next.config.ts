import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Built to static files in out/, which the FastAPI backend serves.
  output: "export",
  // Emit page/index.html, which is what the backend's static file server expects.
  trailingSlash: true,
};

export default nextConfig;
