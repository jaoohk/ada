"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Presence } from "@/lib/store";
import { DiscordRpcClient, type RpcActivity, type RpcStatus } from "@/lib/discord-rpc";

type FormState = Omit<Presence, "updatedAt">;
type TabId = "personalizar" | "biblioteca";
type Status = { kind: "ok" | "err" | "info"; text: string } | null;
type CatalogGame = { id: string; name: string; icon?: string };

const RPC_LABEL: Record<RpcStatus, string> = {
  idle: "desconectado",
  connecting: "conectando",
  authorizing: "autorizando",
  ready: "conectado",
  error: "erro",
};

function toActivity(presence: FormState): RpcActivity {
  // Status personalizado: o Discord mostra o texto cru ("Fumando"), sem verbo.
  if (presence.type === 4) {
    return { type: 4, state: presence.customText.trim() };
  }

  const assets: NonNullable<RpcActivity["assets"]> = {};
  if (presence.largeImage) assets.large_image = presence.largeImage;
  if (presence.largeText) assets.large_text = presence.largeText;
  if (presence.smallImage) assets.small_image = presence.smallImage;
  if (presence.smallText) assets.small_text = presence.smallText;

  const activity: RpcActivity = { type: presence.type ?? 0, timestamps: { start: Date.now() } };
  if (presence.details) activity.details = presence.details;
  if (presence.state) activity.state = presence.state;
  if (Object.keys(assets).length > 0) activity.assets = assets;
  if (presence.buttonLabel && presence.buttonUrl) {
    activity.buttons = [{ label: presence.buttonLabel, url: presence.buttonUrl }];
  }
  return activity;
}

const TYPE_LABEL: Record<number, string> = {
  0: "Jogando",
  2: "Ouvindo",
  3: "Assistindo",
  4: "Personalizado",
  5: "Competindo",
};

// Padrão do "Redefinir". Espelha defaultPresence() de lib/store.ts sem importar o módulo de servidor.
function defaultForm(appIdFromEnv: string): FormState {
  return {
    enabled: false,
    applicationId: appIdFromEnv,
    gameName: "",
    type: 0,
    customText: "",
    details: "Na dashboard",
    state: "configurando meu RPC",
    largeImage: "",
    largeText: "",
    smallImage: "",
    smallText: "",
    buttonLabel: "",
    buttonUrl: "",
    startedAt: "",
  };
}

// Assinatura dos campos editáveis, para saber se há alterações não salvas.
function snapshot(f: FormState): string {
  return JSON.stringify([
    f.enabled,
    f.applicationId,
    f.gameName,
    f.type,
    f.customText,
    f.details,
    f.state,
    f.largeImage,
    f.largeText,
    f.smallImage,
    f.smallText,
    f.buttonLabel,
    f.buttonUrl,
    f.startedAt,
  ]);
}

type AgentInfo = { online: boolean; lastSeen: string | null };

export function RpcEditor({ appIdFromEnv, siteUrl }: { appIdFromEnv: string; siteUrl: string }) {
  const [data, setData] = useState<{ presence: Presence; agentToken: string; agent?: AgentInfo } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/rpc", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
        if (alive) setData(body);
      })
      .catch((err) => alive && setError(err instanceof Error ? err.message : "falha ao carregar"));
    return () => {
      alive = false;
    };
  }, []);

  if (error) return <p className="err">Não consegui carregar a configuração: {error}</p>;
  if (!data) return <p className="muted">Carregando configuração…</p>;

  return (
    <Editor
      initial={data.presence}
      agentToken={data.agentToken}
      agent={data.agent ?? { online: false, lastSeen: null }}
      appIdFromEnv={appIdFromEnv}
      siteUrl={siteUrl}
    />
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}

function Editor({
  initial,
  agentToken,
  agent,
  appIdFromEnv,
  siteUrl,
}: {
  initial: Presence;
  agentToken: string;
  agent: AgentInfo;
  appIdFromEnv: string;
  siteUrl: string;
}) {
  const [form, setForm] = useState<FormState>({
    ...initial,
    applicationId: initial.applicationId || appIdFromEnv,
    startedAt: initial.startedAt ?? "",
  });
  const [hoursAgo, setHoursAgo] = useState<number | string>(() => {
    const parsed = initial.startedAt ? Date.parse(initial.startedAt) : NaN;
    return Number.isFinite(parsed)
      ? Math.max(0, Math.round(((Date.now() - parsed) / 3_600_000) * 10) / 10)
      : 0;
  });
  const [savedSnapshot, setSavedSnapshot] = useState(() => snapshot(form));
  const [status, setStatus] = useState<Status>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<TabId>("personalizar");
  const [token, setToken] = useState(agentToken);
  const [revealed, setRevealed] = useState(false);
  const [tokenBusy, setTokenBusy] = useState(false);
  const [tokenNote, setTokenNote] = useState<string | null>(null);
  const rpc = useRef<DiscordRpcClient | null>(null);
  const [rpcStatus, setRpcStatus] = useState<RpcStatus>("idle");
  const [rpcNote, setRpcNote] = useState<string | null>(null);
  const [sdk, setSdk] = useState<{
    authorized: boolean;
    configured?: boolean;
    connected?: boolean;
    ready?: boolean;
  } | null>(null);
  const [sdkBusy, setSdkBusy] = useState(false);
  const [sdkNote, setSdkNote] = useState<string | null>(null);
  const [sdkQuery, setSdkQuery] = useState<string | null>(null);

  // Abas controladas pelo hash (#personalizar / #biblioteca), que a sidebar também usa.
  useEffect(() => {
    const sync = () => setTab(window.location.hash === "#biblioteca" ? "biblioteca" : "personalizar");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => () => rpc.current?.close(), []);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/rpc/sdk/status", { cache: "no-store" })
        .then((res) => res.json())
        .then((body) => {
          if (alive) setSdk(body);
        })
        .catch(() => {});

    void load();
    const timer = setInterval(load, 12000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const value = params.get("sdk");
    if (value) {
      const missing = params.get("missing");
      setSdkQuery(missing ? `${value} (${missing})` : value);
    }
  }, []);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const dirty = snapshot(form) !== savedSnapshot;

  // O chip fala do serviço de presença (VPS), não do companion local.
  const serviceOnline = Boolean(sdk?.ready || sdk?.connected);

  const artUrl = useMemo(
    () => (/^https?:\/\//i.test(form.largeImage) ? form.largeImage : ""),
    [form.largeImage],
  );
  const smallUrl = useMemo(
    () => (/^https?:\/\//i.test(form.smallImage) ? form.smallImage : ""),
    [form.smallImage],
  );

  function chooseTab(next: TabId) {
    setTab(next);
    window.history.replaceState(null, "", next === "biblioteca" ? "#biblioteca" : "#personalizar");
  }

  function reset() {
    setForm(defaultForm(appIdFromEnv));
    setHoursAgo(0);
    setStatus({ kind: "info", text: "Campos redefinidos para o padrão. Salve para aplicar." });
  }

  async function publishRpc(presence: FormState) {
    const client = rpc.current;
    if (!client) return;
    try {
      await client.setActivity(presence.enabled ? toActivity(presence) : null);
      setRpcNote(presence.enabled ? "Presença publicada no Discord." : "Atividade limpa no Discord.");
    } catch (err) {
      setRpcNote(err instanceof Error ? err.message : "falha ao publicar");
    }
  }

  async function connectRpc() {
    setRpcNote(null);
    if (!appIdFromEnv) {
      setRpcNote("DISCORD_CLIENT_ID não configurado no servidor.");
      return;
    }

    const client = new DiscordRpcClient(appIdFromEnv, (status, detail) => {
      setRpcStatus(status);
      if (detail) setRpcNote(detail);
    });
    rpc.current?.close();
    rpc.current = client;

    try {
      await client.connect();
      setRpcNote("Conectado. A presença é publicada automaticamente.");
      await client.setActivity(form.enabled ? toActivity(form) : null);
    } catch (err) {
      setRpcNote(err instanceof Error ? err.message : "falha ao conectar");
      client.close();
      rpc.current = null;
    }
  }

  function disconnectRpc() {
    rpc.current?.close();
    rpc.current = null;
    setRpcStatus("idle");
    setRpcNote("Desconectado do Discord local.");
  }

  async function publishSdk() {
    setSdkBusy(true);
    setSdkNote(null);
    try {
      const res = await fetch("/api/rpc/sdk/publish", { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
      setSdkNote("Presença publicada via Discord Social SDK.");
      setSdk((current) => (current ? { ...current, connected: true, ready: true } : current));
    } catch (error) {
      setSdkNote(error instanceof Error ? error.message : "falha ao publicar");
    } finally {
      setSdkBusy(false);
    }
  }

  async function save() {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/rpc", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const body = (await res.json()) as { error?: string; presence?: Presence };
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
      if (body.presence) {
        const next: FormState = { ...body.presence, applicationId: body.presence.applicationId || appIdFromEnv };
        setForm(next);
        setSavedSnapshot(snapshot(next));
      }
      setStatus({ kind: "ok", text: "Salvo. O agente aplica em até 5 segundos." });
      if (body.presence && rpc.current) void publishRpc(body.presence);
      if (sdk?.authorized) void publishSdk();
    } catch (err) {
      setStatus({ kind: "err", text: err instanceof Error ? err.message : "falha ao salvar" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="dash-head">
        <div>
          <h1>Rich Presence</h1>
          <p>
            Monte a presença aqui; o serviço publica direto no seu perfil. Nenhum token do Discord passa pelo
            navegador.
          </p>
        </div>

        <div className="dash-actions">
          <span className={`agent-chip${serviceOnline ? " is-on" : ""}`} title="Serviço de presença (VPS)">
            <span className="agent-dot" aria-hidden="true" />
            {serviceOnline ? "Agente online" : "Agente offline"}
          </span>
          <button className="btn btn-ghost" type="button" onClick={reset}>
            Redefinir
          </button>
          <button
            className="toggle"
            type="button"
            role="switch"
            aria-checked={form.enabled}
            onClick={() => set("enabled", !form.enabled)}
          >
            <span className="toggle-track" aria-hidden="true">
              <span className="toggle-knob" />
            </span>
            {form.enabled ? "Ativado" : "Desativado"}
          </button>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Seções do Rich Presence">
        <button
          className="tab"
          type="button"
          role="tab"
          aria-selected={tab === "personalizar"}
          onClick={() => chooseTab("personalizar")}
        >
          Personalizar
        </button>
        <button
          className="tab"
          type="button"
          role="tab"
          aria-selected={tab === "biblioteca"}
          onClick={() => chooseTab("biblioteca")}
        >
          Biblioteca de jogos
        </button>
      </div>

      <div key={tab} className="tab-panel">
        {tab === "biblioteca" ? (
        <GameLibrary
          onPick={(game) => {
            setForm((prev) => ({
              ...prev,
              applicationId: game.id,
              gameName: game.name,
              largeImage: game.icon ? game.icon.replace(/size=\d+/, "size=4096") : prev.largeImage,
              largeText: game.name,
            }));
            chooseTab("personalizar");
            setStatus({ kind: "info", text: `${game.name} selecionado. Salve para aplicar.` });
          }}
        />
      ) : (
        <div className="two-col">
          <div className="stack">
            <section className="card panel">
              <div className="panel-head">
                <h2>Atividade</h2>
                <p>O que aparece na linha de status do seu perfil.</p>
              </div>
              <div className="form-grid">
                {form.type === 4 ? (
                  <Field id="rpc-custom" label="Texto do status">
                    <input
                      id="rpc-custom"
                      maxLength={128}
                      value={form.customText}
                      placeholder="Fumando"
                      onChange={(event) => set("customText", event.target.value)}
                    />
                  </Field>
                ) : (
                  <Field id="rpc-game" label="Jogo / nome da atividade">
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        id="rpc-game"
                        maxLength={128}
                        value={form.gameName}
                        placeholder="Forza Horizon"
                        onChange={(event) => set("gameName", event.target.value)}
                        style={{ flex: 1 }}
                      />
                      <button
                        className="btn btn-ghost btn-sm"
                        type="button"
                        title="Voltar para a imagem e o nome da Ada"
                        onClick={() => {
                          const icon = `${window.location.origin}/brand/icon-1024.png`;
                          setForm((prev) => ({
                            ...prev,
                            applicationId: appIdFromEnv,
                            gameName: "Ada",
                            largeImage: icon,
                            largeText: "Ada",
                          }));
                          setStatus({ kind: "info", text: "Imagem e nome da Ada restaurados. Salve para aplicar." });
                        }}
                      >
                        Usar Ada
                      </button>
                    </div>
                  </Field>
                )}
                <Field id="rpc-hours" label="Presença iniciada há (horas)">
                  <input
                    id="rpc-hours"
                    type="number"
                    min={0}
                    step={0.5}
                    value={hoursAgo}
                    onChange={(event) => {
                      const raw = event.target.value;
                      const value = Math.min(Math.max(Number(raw) || 0, 0), 800_000);
                      setHoursAgo(raw === "" ? "" : value);
                      if (Number.isFinite(value) && value >= 0) {
                        set("startedAt", new Date(Date.now() - value * 3_600_000).toISOString());
                      }
                    }}
                  />
                </Field>
                <div className="row">
                  <Field id="rpc-type" label="Tipo">
                    <select id="rpc-type" value={form.type} onChange={(event) => set("type", Number(event.target.value))}>
                      {Object.entries(TYPE_LABEL).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field id="rpc-app" label="Application ID (opcional)">
                    <input
                      id="rpc-app"
                      value={form.applicationId}
                      placeholder="123456789012345678"
                      onChange={(event) => set("applicationId", event.target.value)}
                    />
                  </Field>
                </div>
                {form.type === 4 ? null : (
                  <div className="row">
                    <Field id="rpc-details" label="Detalhes (linha 1)">
                      <input
                        id="rpc-details"
                        maxLength={128}
                        value={form.details}
                        placeholder="Na dashboard"
                        onChange={(event) => set("details", event.target.value)}
                      />
                    </Field>
                    <Field id="rpc-state" label="Estado (linha 2)">
                      <input
                        id="rpc-state"
                        maxLength={128}
                        value={form.state}
                        placeholder="configurando meu RPC"
                        onChange={(event) => set("state", event.target.value)}
                      />
                    </Field>
                  </div>
                )}
              </div>
            </section>

            {form.type === 4 ? null : (
              <>
                <section className="card panel">
                  <div className="panel-head">
                    <h2>Imagens</h2>
                <p>Use uma URL https ou uma asset key do portal do Discord.</p>
              </div>
              <div className="form-grid">
                <div className="row">
                  <Field id="rpc-large" label="Imagem grande (URL ou asset key)">
                    <input
                      id="rpc-large"
                      value={form.largeImage}
                      placeholder="https://… ou mp:external/…"
                      onChange={(event) => set("largeImage", event.target.value)}
                    />
                  </Field>
                  <Field id="rpc-large-text" label="Texto da imagem grande">
                    <input
                      id="rpc-large-text"
                      maxLength={128}
                      value={form.largeText}
                      onChange={(event) => set("largeText", event.target.value)}
                    />
                  </Field>
                </div>
                <div className="row">
                  <Field id="rpc-small" label="Imagem pequena">
                    <input
                      id="rpc-small"
                      value={form.smallImage}
                      placeholder="https://…"
                      onChange={(event) => set("smallImage", event.target.value)}
                    />
                  </Field>
                  <Field id="rpc-small-text" label="Texto da imagem pequena">
                    <input
                      id="rpc-small-text"
                      maxLength={128}
                      value={form.smallText}
                      onChange={(event) => set("smallText", event.target.value)}
                    />
                  </Field>
                </div>
              </div>
            </section>

            <section className="card panel">
              <div className="panel-head">
                <h2>Botão</h2>
                <p>Até um botão com link http(s), exibido no perfil.</p>
              </div>
              <div className="row">
                <Field id="rpc-btn-label" label="Botão — texto">
                  <input
                    id="rpc-btn-label"
                    maxLength={32}
                    value={form.buttonLabel}
                    placeholder="Abrir dashboard"
                    onChange={(event) => set("buttonLabel", event.target.value)}
                  />
                </Field>
                <Field id="rpc-btn-url" label="Botão — URL">
                  <input
                    id="rpc-btn-url"
                    value={form.buttonUrl}
                    placeholder="https://seusite.com"
                    onChange={(event) => set("buttonUrl", event.target.value)}
                  />
                </Field>
              </div>
            </section>
              </>
            )}

            <div className="save-bar">
              <div className="save-note">
                {status ? (
                  <span className={status.kind === "ok" ? "ok" : status.kind === "err" ? "err" : "muted"}>
                    {status.text}
                  </span>
                ) : dirty ? (
                  <span className="muted">Alterações não salvas.</span>
                ) : (
                  <span className="muted">Tudo salvo.</span>
                )}
              </div>
              <button className="btn btn-primary" type="button" onClick={save} disabled={saving}>
                {saving ? "Salvando…" : "Salvar presença"}
              </button>
            </div>

            <section className="card panel">
              <div className="panel-head panel-head-row">
                <div>
                  <h2>Discord Social SDK</h2>
                  <p>Publica a atividade direto no perfil, sem cliente desktop.</p>
                </div>
                <span className={`agent-chip${sdk?.ready ? " is-on" : ""}`}>
                  <span className="agent-dot" />
                  {sdk?.ready ? "publicando" : sdk?.authorized ? "autorizado" : "desconectado"}
                </span>
              </div>
              <p className="muted small">
                Conecta com OAuth usando a camada social oficial do Discord. Não precisa do companion nem do Discord
                aberto.
              </p>
              <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
                {!sdk?.authorized ? (
                  <a className="btn btn-primary" href="/api/rpc/sdk/authorize">
                    Conectar com Discord
                  </a>
                ) : (
                  <button className="btn btn-primary" type="button" onClick={() => void publishSdk()} disabled={sdkBusy}>
                    {sdkBusy ? "Publicando…" : "Publicar agora"}
                  </button>
                )}
                {sdk?.authorized && !sdk?.ready ? (
                  <span className="muted small">aguardando o serviço conectar…</span>
                ) : null}
              </div>
              {sdkNote ? <p className="muted small" style={{ marginTop: 8 }}>{sdkNote}</p> : null}
              {sdkQuery ? <p className="muted small" style={{ marginTop: 8 }}>retorno: {sdkQuery}</p> : null}
              {sdk && sdk.configured === false ? (
                <p className="err small" style={{ marginTop: 8 }}>
                  Serviço de presença não configurado no servidor (SDK_SERVICE_URL).
                </p>
              ) : null}
            </section>



            <details className="card panel">
              <summary style={{ cursor: "pointer", listStyle: "none" }}>
                <span style={{ display: "block", fontWeight: 600, fontSize: 15 }}>Companion e token do agente</span>
                <span className="muted small">Clique para ver o token usado por badges e fallback de presença.</span>
              </summary>
              <div className="panel-head">
                <h2>Token do agente</h2>
                <p>
                  Usado pelo companion para os jobs de badges e como fallback de presença. O token vale só para a
                  sua conta e pode ser trocado a qualquer momento.
                </p>
              </div>
              <div className="code token-code">{revealed ? token : `${token.slice(0, 4)}${"•".repeat(16)}${token.slice(-4)}`}</div>
              <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
                <button className="btn btn-ghost" type="button" onClick={() => setRevealed((value) => !value)}>
                  {revealed ? "Ocultar" : "Mostrar"}
                </button>
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(token);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                >
                  {copied ? "Copiado" : "Copiar"}
                </button>
                <button
                  className="btn btn-ghost"
                  type="button"
                  disabled={tokenBusy}
                  onClick={async () => {
                    if (!window.confirm("Gerar um novo token? O agente atual para de funcionar até você atualizar o RPC_TOKEN.")) {
                      return;
                    }
                    setTokenBusy(true);
                    setTokenNote(null);
                    try {
                      const res = await fetch("/api/rpc/token", { method: "POST" });
                      const body = (await res.json()) as { agentToken?: string; error?: string };
                      if (!res.ok || !body.agentToken) throw new Error(body.error ?? `HTTP ${res.status}`);
                      setToken(body.agentToken);
                      setRevealed(true);
                      setTokenNote("Token trocado. Atualize o RPC_TOKEN e reinicie o companion.");
                    } catch (err) {
                      setTokenNote(err instanceof Error ? err.message : "falha ao trocar o token");
                    } finally {
                      setTokenBusy(false);
                    }
                  }}
                >
                  {tokenBusy ? "Trocando…" : "Gerar novo"}
                </button>
              </div>
              {tokenNote ? <p className="muted small" style={{ marginTop: 8 }}>{tokenNote}</p> : null}
              <div className="code" style={{ marginTop: 12, whiteSpace: "pre-wrap" }}>
                {`$env:RPC_BASE="${siteUrl || "https://ada-hq.vercel.app"}"
$env:RPC_CLIENT_ID="${appIdFromEnv}"
$env:RPC_TOKEN="${token.slice(0, 8)}…"
npm run agent`}
              </div>
              <p className="muted small" style={{ marginTop: 8 }}>
                Copie o token completo no botão acima antes de rodar. Fora do dev, o RPC_BASE precisa apontar para o
                site publicado.
              </p>
            </details>
          </div>

          <aside className="col-side">
            <section className="card panel">
              <div className="panel-head">
                <h2>Prévia do perfil</h2>
                <p>Como a presença deve aparecer.</p>
              </div>
              <div className="presence" style={{ marginTop: 14 }}>
                {form.type === 4 ? (
                  <div className="presence-body" style={{ padding: "14px 16px" }}>
                    <div className="presence-app">{form.customText || "Fumando"}</div>
                  </div>
                ) : (
                  <>
                    <div className="presence-head">{TYPE_LABEL[form.type] ?? "Jogando"}</div>
                    <div className="presence-body">
                      <div className="presence-art">{artUrl ? <img src={artUrl} alt="" /> : "🎮"}</div>
                      <div style={{ minWidth: 0 }}>
                        <div className="presence-app">
                          {form.gameName || (form.applicationId ? `App ${form.applicationId.slice(-4)}` : "Ada")}
                        </div>
                        <div className="presence-line">{form.details || "—"}</div>
                        <div className="presence-line">{form.state || "—"}</div>
                        {Number(hoursAgo) > 0 ? (
                          <div className="presence-line" style={{ marginTop: 6, fontSize: 12 }}>
                            há {hoursAgo}h
                          </div>
                        ) : null}
                        {smallUrl ? (
                          <div className="presence-line" style={{ marginTop: 6, fontSize: 12 }}>
                            {form.smallText}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    {form.buttonLabel && form.buttonUrl ? <span className="presence-btn">{form.buttonLabel}</span> : null}
                  </>
                )}
              </div>
              <p className="muted" style={{ marginTop: 14 }}>
                {form.type === 4
                  ? "Status personalizado: o Discord mostra o texto exatamente como você escreveu, sem verbo na frente."
                  : "No Discord Social SDK o nome acima vira a atividade; no RPC local, o Discord mostra o nome do app. Imagens por URL dependem do app estar aprovado para mp:external; caso contrário use uma asset key do portal."}
              </p>
            </section>
          </aside>
        </div>
      )}
      </div>
    </>
  );
}

function initials(name: string): string {
  const parts = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";
}

function GameBadge({ game }: { game: CatalogGame }) {
  const [failed, setFailed] = useState(false);

  if (game.icon && !failed) {
    return (
      <span className="game-badge game-badge--image" aria-hidden="true">
        <img src={game.icon} alt="" width={30} height={30} loading="lazy" onError={() => setFailed(true)} />
      </span>
    );
  }

  return (
    <span className="game-badge" aria-hidden="true">
      {initials(game.name)}
    </span>
  );
}

function GameLibrary({ onPick }: { onPick: (game: CatalogGame) => void }) {
  const [query, setQuery] = useState("");
  const [games, setGames] = useState<CatalogGame[] | null>(null);
  const [total, setTotal] = useState(0);
  const [mode, setMode] = useState<"popular" | "search">("popular");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      setLoading(true);
      fetch(`/api/games?q=${encodeURIComponent(query)}`, { cache: "no-store" })
        .then((res) => res.json())
        .then((body: { games?: CatalogGame[]; total?: number; mode?: "popular" | "search" }) => {
          if (!alive) return;
          setGames(body.games ?? []);
          setTotal(body.total ?? 0);
          setMode(body.mode ?? (query ? "search" : "popular"));
        })
        .catch(() => alive && setGames([]))
        .finally(() => alive && setLoading(false));
    }, 220);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <section className="stack">
      <div className="card panel">
        <div className="panel-head">
          <h2>Biblioteca de jogos</h2>
          <p>Escolha um jogo do catálogo do Discord para usar como atividade.</p>
        </div>

        <input
          className="search-input"
          type="search"
          placeholder="Nome do jogo…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Buscar jogo no catálogo"
        />

        <p className="muted small">
          {loading
            ? "Carregando catálogo…"
            : mode === "popular"
              ? `${total} jogos em destaque`
              : `${total} jogos encontrados`}
        </p>

        <div className="game-grid">
          {(games ?? []).map((game) => (
            <button key={game.id} type="button" className="game-item" onClick={() => onPick(game)}>
              <GameBadge game={game} />
              <span className="game-name">{game.name}</span>
            </button>
          ))}
        </div>

        {!loading && games?.length === 0 ? (
          <p className="muted">Nenhum jogo com esse nome. Tente outra busca.</p>
        ) : null}
      </div>
    </section>
  );
}
