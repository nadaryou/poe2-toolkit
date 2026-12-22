import { DiscordAlertsClient } from "@/app/components/DiscordAlertsClient";
import { getDiscordAlertsPageData } from "@/db/queries/discordAlerts";

export const dynamic = "force-dynamic";

export default function AlertsPage() {
  const initialData = getDiscordAlertsPageData();
  return <DiscordAlertsClient initialData={initialData} />;
}
