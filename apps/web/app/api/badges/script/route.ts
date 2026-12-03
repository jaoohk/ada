import { NextResponse } from "next/server";
import { readSession } from "@/lib/session";
import { agentTokenFor, getBadgeJob } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Gera o snippet que roda no console do Discord desktop e envia a telemetria
 * de horas (endpoint /science). Sem esse passo o Discord não contabiliza.
 */
export async function GET(req: Request) {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });

  const [job, token] = await Promise.all([getBadgeJob(session.uid), agentTokenFor(session.uid)]);
  if (!job || job.status === "done") {
    return NextResponse.json({ error: "nenhum envio pendente" }, { status: 409 });
  }

  const origin = new URL(req.url).origin;
  const hours = job.hours;

  const script = `(async () => {
  "use strict";
  const BASE = ${JSON.stringify(origin)};
  const TOKEN = ${JSON.stringify(token)};
  const HOURS = ${Number(hours)};
  const JOB = ${JSON.stringify(job.id)};

  if (typeof webpackChunkdiscord_app === "undefined") {
    console.error("[Ada] Abra o Discord desktop (não o navegador).");
    return;
  }

  const wreq = (() => {
    const r = webpackChunkdiscord_app.push([[Symbol()], {}, (x) => x]);
    webpackChunkdiscord_app.pop();
    return r;
  })();

  const isHttp = (c) => c && ["get", "post", "del"].every((m) => typeof c[m] === "function");
  const vals = (v) => (v && (typeof v === "object" || typeof v === "function") ? [v, v.default, ...Object.values(v)] : []);

  let client = null;
  for (const [id, factory] of Object.entries(wreq.m || {})) {
    let src = "";
    try { src = typeof factory === "function" ? factory.toString() : ""; } catch (_) {}
    if (!src.includes("HTTPUtils")) continue;
    try { client = vals(wreq(id)).find(isHttp) || client; } catch (_) {}
    if (client) break;
  }
  if (!client) { console.error("[Ada] cliente HTTP interno não encontrado."); return; }

  const uuid = () => crypto.randomUUID();
  const sha = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));

  const me = (await client.get({ url: "/users/@me", query: { with_analytics_token: true } })).body;
  if (!me || !me.analytics_token) {
    console.error("[Ada] ligue 'Usar dados para personalizar minha experiência no Discord'.");
    return;
  }

  const fp = async () => {
    const b = new Uint8Array(146);
    const v = new DataView(b.buffer);
    b[0] = 1; b[1] = 3;
    v.setBigUint64(2, 65432100n, true);
    v.setUint32(10, 1690000000, true);
    v.setUint32(14, 0x02500000, true);
    b.set(await sha("pe_header_" + me.id), 18);
    b.set(await sha(uuid() + me.id), 50);
    b.set(await sha("pe_section_" + me.id), 82);
    b.set(await sha("pe_cert_" + me.id), 114);
    const mask = await sha(me.id + "https://discord.com/careers");
    for (let i = 1; i < b.length; i++) b[i] ^= mask[(i - 1) & 31];
    let s = "";
    for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s);
  };

  const catalog = await client.get({ url: "/applications/detectable" }).then((r) => r.body).catch(() => null);
  const games = (Array.isArray(catalog) ? catalog : catalog && catalog.applications ? catalog.applications : [])
    .map((app) => {
      const win = (app.executables || []).find((e) => e.os === "win32" && e.name);
      const exe = win ? win.name.replace(/^>/, "") : app.name ? app.name.replace(/[^a-zA-Z0-9]/g, "").toLowerCase() + ".exe" : null;
      return exe ? { id: String(app.id), name: app.name, exe } : null;
    })
    .filter(Boolean);

  if (!games.length) { console.error("[Ada] catálogo de jogos indisponível."); return; }

  const fingerprint = await fp();
  const heartbeat = uuid();
  const signature = uuid();
  let seq = 0;

  const MAX = 23 * 3600 * 1000;
  const perGame = Math.max(3600000, Math.ceil((HOURS * 3600000) / Math.min(games.length, 40)));
  const chunks = Math.max(1, Math.ceil(perGame / MAX));
  const chunk = Math.floor(perGame / chunks);
  const now = Date.now();

  console.log("[Ada] enviando " + HOURS + "h em " + Math.min(games.length, 40) + " jogos…");

  for (let gi = 0; gi < Math.min(games.length, 40); gi += 10) {
    const events = [];
    for (const game of games.slice(gi, gi + 10)) {
      for (let c = 0; c < chunks; c++) {
        const end = now - (chunks - 1 - c) * chunk - gi * 1000;
        const start = end - chunk;
        const sid = uuid();
        events.push({ type: "running_game_heartbeat", properties: { client_track_timestamp: start, client_heartbeat_session_id: heartbeat, event_sequence_number: ++seq, game_id: game.id, game_name: game.name, game_metadata: null, game_executable: game.exe, game_detection_enabled: true, initial_heartbeat: true, final_heartbeat: false, game_session_id: sid, duration_tracked_ms: 0, rtc_connection_id: null, media_session_id: null, launch_signature: signature, client_app_state: "focused", client_send_timestamp: start } });
        events.push({ type: "launch_game", properties: { client_track_timestamp: end, client_heartbeat_session_id: heartbeat, event_sequence_number: ++seq, game: game.name, game_id: game.id, verified: true, elevated: false, is_launcher: false, game_platform: "desktop", detection_method: "verified_game", is_overlay_enabled: false, is_overlay_game_enabled: true, is_overlay_game_source: "OOP_DEFAULT_DATABASE", fullscreen_type: "UNKNOWN", hardware_display_count: 1, overlay_method: "Disabled", activity_status_enabled: true, activity_status_shared_guilds: [], current_user_status: "online", game_detection_enabled: true, executable_path: game.exe, voice_channel_id: null, voice_channel_type: null, voice_channel_bitrate: null, voice_channel_guild_id: null, hidden_by_distributor: false, game_metadata: null, executable_fingerprint: fingerprint, client_performance_cpu: null, client_performance_memory: null, cpu_core_count: null, accessibility_features: 0, rendered_locale: "en-US", launch_signature: signature, client_rtc_state: null, client_app_state: "focused", client_send_timestamp: end } });
        events.push({ type: "running_game_heartbeat", properties: { client_track_timestamp: end, client_heartbeat_session_id: heartbeat, event_sequence_number: ++seq, game_id: game.id, game_name: game.name, game_metadata: null, game_executable: game.exe, game_detection_enabled: true, initial_heartbeat: false, final_heartbeat: true, game_session_id: sid, duration_tracked_ms: chunk, rtc_connection_id: null, media_session_id: null, launch_signature: signature, client_app_state: "focused", client_send_timestamp: end } });
      }
    }
    await client.post({ url: "/science", body: { token: me.analytics_token, events } });
    console.log("[Ada] lote " + (gi / 10 + 1) + " enviado");
    await new Promise((r) => setTimeout(r, 700));
  }

  await fetch(BASE + "/api/agent/jobs", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + TOKEN },
    body: JSON.stringify({ status: "done", message: "enviado pelo console do Discord" }),
  }).catch(() => {});

  console.log("[Ada] pronto. O Discord leva de 24 a 48h para contabilizar.");
})();`;

  return new NextResponse(script, {
    headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" },
  });
}
