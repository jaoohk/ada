"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ResourcePicker, type PickerOption } from "@/components/resource-picker";

type Punishment = "delete" | "warn" | "timeout" | "kick" | "ban";

type Config = {
  spam: {
    enabled: boolean;
    maxMentions: number;
    messages: number;
    windowSeconds: number;
    duplicateLimit: number;
    action: Punishment;
    timeoutMinutes: number;
    exemptRoleIds: string[];
    exemptChannelIds: string[];
  };
  raid: {
    enabled: boolean;
    windowSeconds: number;
    ban: number;
    kick: number;
    roleDelete: number;
    webhookCreate: number;
    botAdd: number;
    channelDelete: number;
    quarantineRoleId: string | null;
    logChannelId: string | null;
    whitelistRoleIds: string[];
  };
  ageGate: {
    enabled: boolean;
    minDays: number;
    action: "quarantine" | "timeout" | "kick";
    timeoutMinutes: number;
  };
};

const ACTION_LABEL: Record<Punishment, string> = {
  delete: "apagar a mensagem",
  warn: "avisar",
  timeout: "timeout",
  kick: "expulsar",
  ban: "banir",
};

export function ModerationForm({ guildId, guildName }: { guildId: string; guildName: string }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [logChannelId, setLogChannelId] = useState("");
  const [channels, setChannels] = useState<PickerOption[]>([]);
  const [roles, setRoles] = useState<PickerOption[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;

    const load = async (attempt = 0): Promise<void> => {
      try {
        const res = await fetch(`/api/guilds/${guildId}/resources`, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = await res.json();
        if (!alive) return;
        setChannels(
          (body.channels ?? []).map((channel: { id: string; name: string; type: number }) => ({
            id: channel.id,
            name: `#${channel.name}`,
            hint: channel.type === 4 ? "categoria" : channel.type === 5 ? "anúncios" : undefined,
          })),
        );
        setRoles(
          (body.roles ?? []).map((role: { id: string; name: string; color: number }) => ({
            id: role.id,
            name: role.name,
            color: role.color,
          })),
        );
      } catch {
        if (!alive) return;
        if (attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 700));
          return load(attempt + 1);
        }
        setStatus("não consegui carregar canais/cargos do Discord — recarregue a página");
      }
    };

    void load();
    return () => {
      alive = false;
    };
  }, [guildId]);

  useEffect(() => {
    fetch(`/api/guilds/${guildId}/moderation`, { cache: "no-store" })
      .then((res) => res.json())
      .then((body) => {
        setConfig(body.config);
        setLogChannelId(body.logs?.moderation ?? body.config?.raid?.logChannelId ?? "");
      })
      .catch(() => setStatus("não consegui carregar a configuração"));
  }, [guildId]);

  if (!config) return <p className="muted">Carregando…</p>;

  const set = <K extends keyof Config>(section: K, patch: Partial<Config[K]>) =>
    setConfig((prev) => (prev ? { ...prev, [section]: { ...prev[section], ...patch } } : prev));

  async function save() {
    if (!config) return;
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/moderation`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          config: { ...config, raid: { ...config.raid, logChannelId: config.raid.logChannelId || logChannelId || null } },
          logChannelId: logChannelId || null,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
      setStatus("Salvo. O bot aplica em até 10 segundos.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "falha ao salvar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="dash-head">
        <div>
          <Link className="back-link" href={`/dashboard/servers/${guildId}`}>
            ← {guildName}
          </Link>
          <h1>Moderação</h1>
          <p>Anti-spam, anti-raid e age-gate aplicados pelo bot neste servidor.</p>
        </div>
        <button className="btn btn-primary" type="button" onClick={() => void save()} disabled={saving}>
          {saving ? "Salvando…" : "Salvar"}
        </button>
      </div>

      <div className="two-col">
        <div className="stack">
          <section className="card panel">
            <div className="panel-head">
              <h2>Anti-spam</h2>
              <p>Reage a flood, menções em massa e mensagens repetidas.</p>
            </div>

            <label className="check-row" style={{ marginBottom: 14 }}>
              <input
                type="checkbox"
                checked={config.spam.enabled}
                onChange={(event) => set("spam", { enabled: event.target.checked })}
              />
              Ativado
            </label>

            <div className="row">
              <div className="field">
                <label>Menções por mensagem</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={config.spam.maxMentions}
                  onChange={(event) => set("spam", { maxMentions: Number(event.target.value) })}
                />
              </div>
              <div className="field">
                <label>Mensagens por janela</label>
                <input
                  type="number"
                  min={2}
                  max={30}
                  value={config.spam.messages}
                  onChange={(event) => set("spam", { messages: Number(event.target.value) })}
                />
              </div>
            </div>

            <div className="row">
              <div className="field">
                <label>Janela (segundos)</label>
                <input
                  type="number"
                  min={2}
                  max={60}
                  value={config.spam.windowSeconds}
                  onChange={(event) => set("spam", { windowSeconds: Number(event.target.value) })}
                />
              </div>
              <div className="field">
                <label>Repetições iguais</label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={config.spam.duplicateLimit}
                  onChange={(event) => set("spam", { duplicateLimit: Number(event.target.value) })}
                />
              </div>
            </div>

            <div className="row">
              <div className="field">
                <label>Punição</label>
                <select
                  value={config.spam.action}
                  onChange={(event) => set("spam", { action: event.target.value as Punishment })}
                >
                  {Object.entries(ACTION_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Timeout (minutos)</label>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={config.spam.timeoutMinutes}
                  onChange={(event) => set("spam", { timeoutMinutes: Number(event.target.value) })}
                />
              </div>
            </div>
          </section>

          <section className="card panel">
            <div className="panel-head">
              <h2>Anti-raid</h2>
              <p>Monitora o audit log e reage a ações em massa de um mesmo executor.</p>
            </div>

            <label className="check-row" style={{ marginBottom: 14 }}>
              <input
                type="checkbox"
                checked={config.raid.enabled}
                onChange={(event) => set("raid", { enabled: event.target.checked })}
              />
              Ativado
            </label>

            <div className="row">
              <div className="field">
                <label>Janela (segundos)</label>
                <input
                  type="number"
                  min={10}
                  max={600}
                  value={config.raid.windowSeconds}
                  onChange={(event) => set("raid", { windowSeconds: Number(event.target.value) })}
                />
              </div>
              <div className="field">
                <label>Banimentos</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={config.raid.ban}
                  onChange={(event) => set("raid", { ban: Number(event.target.value) })}
                />
              </div>
            </div>

            <div className="row">
              <div className="field">
                <label>Expulsões</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={config.raid.kick}
                  onChange={(event) => set("raid", { kick: Number(event.target.value) })}
                />
              </div>
              <div className="field">
                <label>Exclusões de cargo</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={config.raid.roleDelete}
                  onChange={(event) => set("raid", { roleDelete: Number(event.target.value) })}
                />
              </div>
            </div>

            <div className="row">
              <div className="field">
                <label>Webhooks criados</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={config.raid.webhookCreate}
                  onChange={(event) => set("raid", { webhookCreate: Number(event.target.value) })}
                />
              </div>
              <div className="field">
                <label>Bots adicionados</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={config.raid.botAdd}
                  onChange={(event) => set("raid", { botAdd: Number(event.target.value) })}
                />
              </div>
            </div>

            <div className="row">
              <ResourcePicker
                label="Canal de logs"
                value={logChannelId}
                options={channels}
                onChange={setLogChannelId}
                placeholder="Escolher canal"
                emptyLabel="Nenhum (sem logs)"
                hint="Onde o bot manda os avisos de moderação."
              />
              <ResourcePicker
                label="Cargo de quarentena"
                value={config.raid.quarantineRoleId ?? ""}
                options={roles}
                onChange={(id) => set("raid", { quarantineRoleId: id || null })}
                placeholder="Escolher cargo"
                emptyLabel="Nenhum (remove cargos perigosos)"
                hint="Aplicado ao executor quando o anti-raid dispara."
              />
            </div>
          </section>

          <section className="card panel">
            <div className="panel-head">
              <h2>Age-gate</h2>
              <p>Contas muito novas recebem quarentena, timeout ou expulsão ao entrar.</p>
            </div>

            <label className="check-row" style={{ marginBottom: 14 }}>
              <input
                type="checkbox"
                checked={config.ageGate.enabled}
                onChange={(event) => set("ageGate", { enabled: event.target.checked })}
              />
              Ativado
            </label>

            <div className="row">
              <div className="field">
                <label>Idade mínima (dias)</label>
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={config.ageGate.minDays}
                  onChange={(event) => set("ageGate", { minDays: Number(event.target.value) })}
                />
              </div>
              <div className="field">
                <label>Ação</label>
                <select
                  value={config.ageGate.action}
                  onChange={(event) =>
                    set("ageGate", { action: event.target.value as "quarantine" | "timeout" | "kick" })
                  }
                >
                  <option value="quarantine">Quarentena (cargo)</option>
                  <option value="timeout">Timeout</option>
                  <option value="kick">Expulsar</option>
                </select>
              </div>
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="card panel">
            <div className="panel-head">
              <h2>Prévia</h2>
              <p>Como as regras vão aparecer para a sua equipe.</p>
            </div>

            <ul className="rule-preview">
              <li>
                <strong>Anti-spam:</strong> {config.spam.messages} mensagens em {config.spam.windowSeconds}s ou mais de{" "}
                {config.spam.maxMentions} menções → {ACTION_LABEL[config.spam.action]}
                {config.spam.action === "timeout" ? ` (${config.spam.timeoutMinutes} min)` : ""}.
              </li>
              <li>
                <strong>Anti-raid:</strong> {config.raid.ban} bans, {config.raid.kick} kicks,{" "}
                {config.raid.roleDelete} cargos ou {config.raid.webhookCreate} webhooks em{" "}
                {config.raid.windowSeconds}s → cargos perigosos removidos.
              </li>
              <li>
                <strong>Age-gate:</strong>{" "}
                {config.ageGate.enabled
                  ? `contas com menos de ${config.ageGate.minDays} dias → ${config.ageGate.action}.`
                  : "desligado."}
              </li>
              <li>
                <strong>Logs:</strong>{" "}
                {logChannelId
                  ? `canal ${channels.find((channel) => channel.id === logChannelId)?.name ?? logChannelId}`
                  : "sem canal configurado"}
                .
              </li>
            </ul>

            {status ? (
              <p className={status.startsWith("Salvo") ? "ok small" : "err small"} style={{ marginTop: 12 }}>
                {status}
              </p>
            ) : null}
          </section>

          <section className="card panel">
            <div className="panel-head">
              <h2>Isenções</h2>
              <p>Quem nunca é punido automaticamente.</p>
            </div>
            <p className="muted small">
              Dono do servidor e membros com <strong>Gerenciar mensagens</strong> são ignorados. Cargos e canais
              isentos entram na próxima atualização (campo já existe no schema).
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
