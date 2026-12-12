import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import { publicBaseUrl } from "./net";
import { MemoryRoomStore } from "./rooms/store";
import { attachSockets } from "./socket";

const port = Number(process.env.PORT) || 3000;
const dev = process.env.NODE_ENV !== "production";

const app = next({ dev });
await app.prepare();
const handle = app.getRequestHandler();
const upgrade = app.getUpgradeHandler();

const server = createServer((req, res) => void handle(req, res));
const io = new Server(server, {
  maxHttpBufferSize: 4096,
  // Refuse les connexions ouvertes par une page d'un autre site.
  allowRequest: (req, done) => {
    const origin = req.headers.origin;
    done(null, !origin || origin.replace(/^https?:\/\//, "") === req.headers.host);
  },
});
server.on("upgrade", (req, socket, head) => {
  if (!req.url?.startsWith("/socket.io")) void upgrade(req, socket, head);
});
attachSockets(io, new MemoryRoomStore(), port);

// Dans un conteneur, Node ignore ces signaux si on ne les traite pas.
for (const signal of ["SIGTERM", "SIGINT"] as const) process.on(signal, () => process.exit(0));

server.listen(port, "0.0.0.0", () => {
  console.log(`\n🎉 Bloume Party est prête !`);
  console.log(`   Sur ce PC (la télé) : http://localhost:${port}`);
  console.log(`   Sur les téléphones  : ${publicBaseUrl(port)}\n`);
});
