import { PlatformForm } from "./platform-form";
import { requireSession } from "@/lib/session";

export default async function PlatformPage() {
  await requireSession("/dashboard/tools/platform");
  return <PlatformForm />;
}
