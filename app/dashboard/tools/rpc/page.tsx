import { RpcEditor } from "./rpc-editor";
import { requireSession } from "@/lib/session";

export default async function RpcToolPage() {
  await requireSession("/dashboard/tools/rpc");
  return <RpcEditor appIdFromEnv={process.env.DISCORD_CLIENT_ID ?? ""} />;
}
