import type { Presence } from "./store";

export type SdkActivity = {
  name: string;
  type?: number;
  details?: string;
  state?: string;
  largeImage?: string;
  largeText?: string;
  smallImage?: string;
  smallText?: string;
  buttons?: Array<{ label: string; url: string }>;
  start: number;
};

export function sdkServiceConfigured(): boolean {
  return Boolean(process.env.SDK_SERVICE_URL);
}

export function activityFromPresence(presence: Presence): SdkActivity {
  const rawStart = presence.startedAt || presence.updatedAt;
  const startMs = rawStart ? Date.parse(rawStart) : NaN;
  const start = Math.floor((Number.isFinite(startMs) ? startMs : Date.now()) / 1000);

  // Status personalizado (tipo 4): só o texto, do jeito que a pessoa escreveu.
  if (presence.type === 4) {
    return { name: "Custom Status", type: 4, state: presence.customText || " ", start };
  }

  const activity: SdkActivity = {
    name: presence.gameName || "Ada",
    type: presence.type ?? 0,
    start,
  };
  if (presence.details) activity.details = presence.details;
  if (presence.state) activity.state = presence.state;
  if (presence.largeImage) activity.largeImage = presence.largeImage;
  if (presence.largeText) activity.largeText = presence.largeText;
  if (presence.smallImage) activity.smallImage = presence.smallImage;
  if (presence.smallText) activity.smallText = presence.smallText;
  if (presence.buttonLabel && presence.buttonUrl) {
    activity.buttons = [{ label: presence.buttonLabel, url: presence.buttonUrl }];
  }
  return activity;
}

export async function publishToService(uid: string, token: string, presence: Presence): Promise<unknown> {
  const url = process.env.SDK_SERVICE_URL;
  if (!url) throw new Error("SDK_SERVICE_URL não configurado");
  const res = await fetch(`${url.replace(/\/$/, "")}/presence`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-service-key": process.env.SDK_SERVICE_KEY ?? "",
    },
    body: JSON.stringify({
      uid,
      token,
      activity: presence.enabled ? activityFromPresence(presence) : null,
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `serviço HTTP ${res.status}`);
  return body;
}

export async function sdkServiceStatus(
  uid: string,
): Promise<{ connected: boolean; ready: boolean; name?: string; type?: number } | null> {
  const url = process.env.SDK_SERVICE_URL;
  if (!url) return null;
  const res = await fetch(`${url.replace(/\/$/, "")}/status?uid=${encodeURIComponent(uid)}`, {
    headers: { "x-service-key": process.env.SDK_SERVICE_KEY ?? "" },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as { connected: boolean; ready: boolean; name?: string; type?: number };
}
