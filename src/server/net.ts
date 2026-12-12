import { networkInterfaces } from "node:os";

const VIRTUAL = /virtual|vethernet|wsl|docker|vmware|hyper-v|loopback|tailscale|zerotier|vpn|hamachi|bluetooth/i;

function rank(name: string, ip: string): number {
  let score = VIRTUAL.test(name) ? 100 : 0;
  if (ip.startsWith("192.168.56.")) score += 50; // VirtualBox
  if (ip.startsWith("192.168.")) return score;
  if (ip.startsWith("10.")) return score + 1;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return score + 2;
  return score + 10;
}

export function localIp(): string {
  const found = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? []).filter((i) => i.family === "IPv4" && !i.internal).map((i) => ({ name, ip: i.address })),
  );
  found.sort((a, b) => rank(a.name, a.ip) - rank(b.name, b.ip));
  return found[0]?.ip ?? "localhost";
}

/** Adresse mise dans le QR code. PUBLIC_URL accepte "192.168.1.20" ou "http://mon-pc:3000". */
export function publicBaseUrl(port: number, forced = process.env.PUBLIC_URL, ip = localIp()): string {
  const text = forced?.trim();
  if (!text) return `http://${ip}:${port}`;
  if (/^https?:\/\//i.test(text)) return new URL(text).origin;
  return `http://${text.includes(":") ? text : `${text}:${port}`}`;
}

type Headers = Record<string, string | string[] | undefined>;
const lastValue = (header: Headers[string]) => String(header ?? "").split(",").at(-1)!.trim();

/** Derrière un proxy (Coolify), la vraie adresse du joueur est la dernière ajoutée à X-Forwarded-For. */
export function clientIp(headers: Headers, address: string, trustProxy: boolean): string {
  return (trustProxy && lastValue(headers["x-forwarded-for"])) || address;
}

/** Adresse du QR code : PUBLIC_URL, sinon le domaine du proxy, sinon l'IP locale du PC. */
export function joinBaseUrl(headers: Headers, port: number, trustProxy: boolean, forced = process.env.PUBLIC_URL): string {
  if (!forced?.trim() && trustProxy && headers.host) {
    // Traefik annonce « wss » (et non « https ») sur une connexion WebSocket.
    const proto = ["https", "wss"].includes(lastValue(headers["x-forwarded-proto"])) ? "https" : "http";
    return `${proto}://${lastValue(headers.host)}`;
  }
  return publicBaseUrl(port, forced);
}
