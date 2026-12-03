import { RpcEditor } from "./rpc-editor";
import { requireSession } from "@/lib/session";

export default async function RpcToolPage() {
  await requireSession("/dashboard/tools/rpc");
  const appId = process.env.DISCORD_RPC_CLIENT_ID ?? process.env.DISCORD_CLIENT_ID ?? "";
  return <RpcEditor appIdFromEnv={appId} siteUrl={process.env.NEXT_PUBLIC_SITE_URL ?? ""} />;
}
