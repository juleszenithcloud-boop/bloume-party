import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// En développement, Next.js bloque les ressources demandées depuis une autre adresse
// que localhost : sans cette liste, les téléphones ne pourraient pas utiliser la page.
const lanHosts = Object.values(networkInterfaces())
  .flat()
  .filter((i) => i && i.family === "IPv4" && !i.internal)
  .map((i) => i!.address);

const forced = process.env.PUBLIC_URL?.replace(/^https?:\/\//, "").replace(/[:/].*$/, "");

const config: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", ...lanHosts, ...(forced ? [forced] : [])],
  devIndicators: false,
};

export default config;
