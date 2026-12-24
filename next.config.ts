import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Ne laisse pas `next dev` créer un fichier AGENTS.md dans le dépôt.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Le badge de développement cacherait sinon la date et les commandes de la carte.
  devIndicators: { position: "bottom-left" },
  // Autorise l'aperçu du serveur de développement dans GitHub Codespaces.
  allowedDevOrigins: ["*.app.github.dev"],
};

export default nextConfig;
