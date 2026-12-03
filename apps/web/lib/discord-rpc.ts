/**
 * Cliente do RPC local do Discord (transporte WebSocket, porta 6463).
 *
 * O Discord desktop expõe um servidor RPC em 127.0.0.1:6463. O navegador
 * conecta nele, autoriza o app (modal do Discord) e publica a atividade
 * sem precisar de companion. O token de atividade fica no localStorage.
 */

export type RpcStatus = "idle" | "connecting" | "authorizing" | "ready" | "error";

export type RpcActivity = {
  type?: number;
  details?: string;
  state?: string;
  timestamps?: { start?: number };
  assets?: {
    large_image?: string;
    large_text?: string;
    small_image?: string;
    small_text?: string;
  };
  buttons?: Array<{ label: string; url: string }>;
};

type Pending = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

const STORAGE_KEY = "ada.rpc.auth";
const SCOPES = ["rpc", "rpc.activities.write"];

type StoredAuth = { token: string; expiresAt: number };

function loadAuth(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAuth;
    if (!parsed.token || parsed.expiresAt <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveAuth(auth: StoredAuth) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
  } catch {
    /* modo privado: segue sem persistir */
  }
}

function clearAuth() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

function closeMessage(code: number): string {
  switch (code) {
    case 4000:
      return "O Discord recusou o Client ID do app.";
    case 4001:
      return `O Discord recusou a origem ${location.origin}. Adicione esse domínio em RPC Origins no Developer Portal do app.`;
    case 4002:
      return "O RPC local está limitando as conexões. Tente de novo em instantes.";
    case 4003:
      return "A autorização foi revogada. Gere uma nova autorização.";
    case 4004:
      return "Versão de RPC inválida.";
    default:
      return `O RPC local fechou a conexão (código ${code}).`;
  }
}

export class DiscordRpcClient {
  private ws: WebSocket | null = null;
  private pending = new Map<string, Pending>();
  private closedByUser = false;

  constructor(
    private clientId: string,
    private onStatus: (status: RpcStatus, detail?: string) => void,
  ) {}

  private setStatus(status: RpcStatus, detail?: string) {
    this.onStatus(status, detail);
  }

  private send(cmd: string, args: unknown, timeoutMs = 15000): Promise<unknown> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error("RPC local não está conectado."));
    }

    const nonce = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(nonce);
        reject(new Error(`tempo esgotado em ${cmd}`));
      }, timeoutMs);
      this.pending.set(nonce, { resolve, reject, timer });
      this.ws!.send(JSON.stringify({ cmd, args, nonce }));
    });
  }

  async connect(): Promise<void> {
    this.setStatus("connecting");
    this.closedByUser = false;

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = (error?: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (error) reject(error);
        else resolve();
      };

      let ws: WebSocket;
      try {
        ws = new WebSocket(`ws://127.0.0.1:6463/?v=1&client_id=${encodeURIComponent(this.clientId)}&encoding=json`);
      } catch {
        finish(
          new Error("O navegador bloqueou o RPC local. Use o companion como alternativa."),
        );
        return;
      }
      this.ws = ws;

      const timer = setTimeout(() => {
        try {
          ws.close();
        } catch {
          /* ignore */
        }
        finish(new Error("Discord desktop não encontrado. Abra o Discord e tente de novo."));
      }, 4500);

      ws.onmessage = (event) => {
        let message: { cmd?: string; evt?: string; nonce?: string; data?: unknown };
        try {
          message = JSON.parse(String(event.data));
        } catch {
          return;
        }

        if (message.evt === "READY" && !settled) finish();

        if (message.nonce && this.pending.has(message.nonce)) {
          const pending = this.pending.get(message.nonce)!;
          this.pending.delete(message.nonce);
          clearTimeout(pending.timer);
          if (message.evt === "ERROR") {
            const data = message.data as { message?: string; code?: number } | undefined;
            pending.reject(new Error(data?.message ?? `erro ${data?.code ?? "desconhecido"}`));
          } else {
            pending.resolve(message.data);
          }
        }
      };

      ws.onerror = () => finish(new Error("Não consegui falar com o RPC local. O Discord está aberto?"));

      ws.onclose = (event) => {
        this.ws = null;
        this.rejectAll(new Error("Conexão com o Discord encerrada."));
        if (!settled) {
          finish(new Error(closeMessage(event.code)));
          return;
        }
        if (!this.closedByUser) {
          this.setStatus("idle", event.reason || undefined);
        }
      };
    });

    await this.authenticate();
  }

  private async authenticate(): Promise<void> {
    const stored = loadAuth();

    if (stored) {
      try {
        await this.send("AUTHENTICATE", { access_token: stored.token });
        this.setStatus("ready");
        return;
      } catch {
        clearAuth();
      }
    }

    this.setStatus("authorizing");
    const data = (await this.send(
      "AUTHORIZE",
      { client_id: this.clientId, scopes: SCOPES },
      120000,
    )) as { code?: string };

    if (!data?.code) throw new Error("O Discord não devolveu o código de autorização.");

    const res = await fetch("/api/rpc/exchange", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: data.code }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      accessToken?: string;
      expiresIn?: number;
      error?: string;
    };
    if (!res.ok || !body.accessToken) {
      throw new Error(body.error ?? `não consegui trocar o código (HTTP ${res.status})`);
    }

    await this.send("AUTHENTICATE", { access_token: body.accessToken });
    saveAuth({
      token: body.accessToken,
      expiresAt: Date.now() + Math.max(60, (body.expiresIn ?? 604800) - 60) * 1000,
    });
    this.setStatus("ready");
  }

  async setActivity(activity: RpcActivity | null): Promise<void> {
    await this.send("SET_ACTIVITY", { pid: 0, activity });
  }

  close(): void {
    this.closedByUser = true;
    this.rejectAll(new Error("RPC desconectado."));
    try {
      this.ws?.close();
    } catch {
      /* ignore */
    }
    this.ws = null;
    this.setStatus("idle");
  }

  private rejectAll(error: Error) {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
  }
}
