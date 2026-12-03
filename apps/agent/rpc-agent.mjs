#!/usr/bin/env node
/**
 * Companion local do Rich Presence.
 *
 * Roda na máquina do usuário, conversa com o cliente do Discord por IPC
 * (\\?\pipe\discord-ipc-0 no Windows) e aplica a presença salva no dashboard.
 *
 *   RPC_BASE=http://localhost:3000 RPC_TOKEN=... RPC_CLIENT_ID=... npm run agent
 *
 * Sem dependências: só `net` e `crypto`.
 */
import net from "node:net";
import { randomUUID } from "node:crypto";

const BASE = (process.env.RPC_BASE ?? "http://localhost:3000").replace(/\/$/, "");
const TOKEN = process.env.RPC_TOKEN ?? "";
const CLIENT_ID = process.env.RPC_CLIENT_ID ?? process.env.DISCORD_CLIENT_ID ?? "";
const POLL_MS = Number(process.env.RPC_POLL_MS ?? 5000);

if (!TOKEN) {
  console.error("Defina RPC_TOKEN (o token aparece em /dashboard/tools/rpc).");
  process.exit(1);
}

const PIPE_OVERRIDE = process.env.RPC_IPC_PATH ?? "";

const pipePath = (index) => {
  if (PIPE_OVERRIDE) return PIPE_OVERRIDE;
  return process.platform === "win32"
    ? `\\\\?\\pipe\\discord-ipc-${index}`
    : `${process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || process.env.TMP || "/tmp"}/discord-ipc-${index}`;
};

const log = (...args) => console.log(`[agent ${new Date().toLocaleTimeString("pt-BR")}]`, ...args);

function encode(op, payload) {
  const json = Buffer.from(JSON.stringify(payload), "utf8");
  const frame = Buffer.alloc(8 + json.length);
  frame.writeUInt32LE(op, 0);
  frame.writeUInt32LE(json.length, 4);
  json.copy(frame, 8);
  return frame;
}

class Ipc {
  constructor(socket) {
    this.socket = socket;
    this.buffer = Buffer.alloc(0);
    this.handlers = new Map();
    socket.on("data", (chunk) => this.onData(chunk));
    socket.on("close", () => this.onClose?.());
  }

  onData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (this.buffer.length >= 8) {
      const op = this.buffer.readUInt32LE(0);
      const length = this.buffer.readUInt32LE(4);
      if (this.buffer.length < 8 + length) return;
      const raw = this.buffer.subarray(8, 8 + length).toString("utf8");
      this.buffer = this.buffer.subarray(8 + length);
      let message;
      try {
        message = JSON.parse(raw);
      } catch {
        continue;
      }
      if (message.nonce && this.handlers.has(message.nonce)) {
        const resolve = this.handlers.get(message.nonce);
        this.handlers.delete(message.nonce);
        resolve(message);
      }
      this.onMessage?.(op, message);
    }
  }

  send(op, payload) {
    if (this.socket.destroyed) return;
    this.socket.write(encode(op, payload));
  }

  request(cmd, args) {
    const nonce = randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.handlers.delete(nonce);
        reject(new Error(`timeout em ${cmd}`));
      }, 5000);
      this.handlers.set(nonce, (message) => {
        clearTimeout(timer);
        resolve(message);
      });
      this.send(1, { cmd, args, nonce });
    });
  }

  close() {
    this.socket.destroy();
  }
}

function connect(index = 0) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(pipePath(index));
    socket.once("connect", () => resolve(socket));
    socket.once("error", (error) => {
      socket.destroy();
      reject(error);
    });
  });
}

async function connectToDiscord(clientId) {
  for (let index = 0; index < 10; index++) {
    try {
      const socket = await connect(index);
      const ipc = new Ipc(socket);
      const ready = new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("READY não chegou")), 5000);
        ipc.onMessage = (_op, message) => {
          if (message?.evt === "READY") {
            clearTimeout(timer);
            resolve(message);
          }
        };
      });
      ipc.send(0, { v: 1, client_id: clientId });
      const info = await ready;
      log(`conectado ao Discord (${info.data?.user?.username ?? "desconhecido"})`);
      return ipc;
    } catch {
      // tenta o próximo pipe
    }
  }
  throw new Error("Discord não encontrado. Abra o app desktop e tente de novo.");
}

async function fetchPresence() {
  const res = await fetch(`${BASE}/api/rpc/state`, {
    headers: { authorization: `Bearer ${TOKEN}` },
    cache: "no-store",
  });
  if (res.status === 401) throw new Error("token do agente inválido");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();

  // heartbeat: o dashboard usa isso para mostrar "Agente online"
  await fetch(`${BASE}/api/agent/heartbeat`, {
    method: "POST",
    headers: { authorization: `Bearer ${TOKEN}` },
  }).catch(() => {});

  return data.presence;
}

let startedAt = Math.floor(Date.now() / 1000);
let signature = "";
let lastActivity = undefined;

function buildActivity(presence) {
  if (!presence?.enabled) return null;

  // Status personalizado: o Discord mostra só o texto.
  if (presence.type === 4) {
    return { type: 4, state: presence.customText || " ", instance: false };
  }

  const activity = { type: presence.type ?? 0, instance: false };
  if (presence.details) activity.details = presence.details;
  if (presence.state) activity.state = presence.state;

  if (presence.largeImage || presence.smallImage) {
    activity.assets = {};
    if (presence.largeImage) activity.assets.large_image = presence.largeImage;
    if (presence.largeText) activity.assets.large_text = presence.largeText;
    if (presence.smallImage) activity.assets.small_image = presence.smallImage;
    if (presence.smallText) activity.assets.small_text = presence.smallText;
  }

  if (presence.buttonLabel && presence.buttonUrl) {
    activity.buttons = [{ label: presence.buttonLabel, url: presence.buttonUrl }];
  }

  activity.timestamps = { start: startedAt };
  return activity;
}

async function main() {
  let ipc = null;
  let clientId = "";

  log(`enviando para ${BASE}`);

  for (;;) {
    try {
      const presence = await fetchPresence();
      const wanted = String(presence?.applicationId || CLIENT_ID || "");
      if (!/^\d+$/.test(wanted)) throw new Error("selecione um jogo ou defina RPC_CLIENT_ID");

      if (!ipc || ipc.socket.destroyed || wanted !== clientId) {
        clientId = wanted;
        ipc = await connectToDiscord(clientId);
        ipc.onClose = () => log("conexão com o Discord caiu");
        lastActivity = undefined;
        log(`conectado como aplicação ${clientId}`);
      }

      const nextSignature = JSON.stringify(presence);

      if (nextSignature !== signature) {
        signature = nextSignature;
        startedAt = Math.floor(Date.now() / 1000);
        log(presence.enabled ? "nova presença recebida" : "presença desligada — limpando atividade");
      }

      const activity = buildActivity(presence);
      const activityKey = JSON.stringify(activity);

      if (activityKey !== lastActivity) {
        if (ipc.socket.destroyed) ipc = await connectToDiscord(clientId);
        const reply = await ipc.request("SET_ACTIVITY", { pid: process.pid, activity });
        if (reply?.evt === "ERROR") {
          log("Discord recusou:", reply.data?.message ?? reply.data);
        } else {
          lastActivity = activityKey;
          log(activity ? "presença aplicada" : "atividade removida");
        }
      }
    } catch (error) {
      log("erro:", error.message);
      if (String(error.message).includes("inválido")) process.exit(1);
    }

    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

process.on("SIGINT", async () => {
  log("encerrando…");
  process.exit(0);
});

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
