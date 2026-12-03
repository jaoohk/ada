import { AccountsPanel } from "./accounts-panel";
import { requireSession } from "@/lib/session";

export default async function AccountsPage() {
  await requireSession("/dashboard/tools/accounts");
  return <AccountsPanel />;
}
