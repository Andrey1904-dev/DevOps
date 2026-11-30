import type { Server } from "node:http";
import { spawn } from "node:child_process";
import { WebSocketServer } from "ws";
import { getLab, ORIGIN, allowedRequest, type LabId } from "./security.ts";

export function attachTerminal(
  server: Server,
  authorize: (token: string) => number,
  resolveContainer: (lab: LabId) => Promise<string>,
) {
  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: 8192,
    perMessageDeflate: false,
    handleProtocols: () => "academy",
  });
  server.on("upgrade", async (req, socket, head) => {
    socket.on("error", () => socket.destroy());
    const [protocol, token] = (
      req.headers["sec-websocket-protocol"] ?? ""
    ).split(/,\s*/);
    if (
      !allowedRequest(req.headers.host, req.headers.origin) ||
      req.headers.origin !== ORIGIN ||
      protocol !== "academy" ||
      !authorize(token)
    )
      return socket.destroy();
    try {
      const match = /^\/terminal\/([a-z-]+)$/.exec(req.url ?? "");
      if (!match) return socket.destroy();
      const id = getLab(match[1]).id as LabId;
      const container = await resolveContainer(id);
      const expires = authorize(token);
      if (!expires || sockets.clients.size >= 1) return socket.destroy();
      sockets.handleUpgrade(req, socket, head, (ws) => {
        const shell = spawn("docker", [
          "exec",
          "-i",
          "--user",
          "1000:1000",
          "-e",
          "TERM=xterm-256color",
          container,
          "script",
          "-qefc",
          "bash -i",
          "/dev/null",
        ]);
        const timer = setTimeout(() => ws.close(), expires - Date.now());
        const write = (chunk: Buffer) => {
          if (ws.bufferedAmount > 1024 * 1024) ws.terminate();
          else if (ws.readyState === ws.OPEN) ws.send(chunk);
        };
        shell.stdout.on("data", write);
        shell.stderr.on("data", write);
        shell.stdin.on("error", () => ws.close());
        shell.once("error", () => ws.close());
        shell.once("close", () => ws.close());
        ws.on("message", (data) => {
          if (!shell.stdin.write(data)) ws.pause();
        });
        shell.stdin.on("drain", () => ws.resume());
        ws.on("error", () => ws.terminate());
        ws.once("close", () => {
          clearTimeout(timer);
          shell.stdin.end();
          shell.kill();
        });
      });
    } catch {
      socket.destroy();
    }
  });
}
