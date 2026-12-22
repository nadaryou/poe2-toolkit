import { notFound } from "next/navigation";
import { BuildDetailClient } from "@/app/components/BuildDetailClient";
import { QuickGuide } from "@/app/components/QuickGuide";
import { getBuildDetailData } from "@/db/queries/builds";

export const dynamic = "force-dynamic";

export default async function BuildDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const initialData = getBuildDetailData(decodeURIComponent(id));

  if (!initialData) {
    notFound();
  }

  return (
    <>
      <QuickGuide pageKey="buildDetail" />
      <BuildDetailClient initialData={initialData} />
    </>
  );
}
