import { BuildListClient } from "@/app/components/BuildListClient";
import { QuickGuide } from "@/app/components/QuickGuide";
import { getBuildListData } from "@/db/queries/builds";

export const dynamic = "force-dynamic";

export default function BuildsPage() {
  const initialData = getBuildListData();
  return (
    <>
      <QuickGuide pageKey="builds" />
      <BuildListClient initialData={initialData} />
    </>
  );
}
