import { BadgesPanel } from "./badges-panel";
import { requireSession } from "@/lib/session";

export default async function BadgesPage() {
  await requireSession("/dashboard/tools/badges");
  return <BadgesPanel />;
}
