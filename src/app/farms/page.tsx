import { FarmRankingClient } from "@/app/components/FarmRankingClient";
import { QuickGuide } from "@/app/components/QuickGuide";
import { getFarmRankingData } from "@/db/queries/farms";

export const dynamic = "force-dynamic";

export default function FarmsPage() {
  const initialData = getFarmRankingData();
  return (
    <>
      <QuickGuide pageKey="farms" />
      <FarmRankingClient initialData={initialData} />
    </>
  );
}
