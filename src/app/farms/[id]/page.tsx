import { notFound } from "next/navigation";
import { FarmDetailClient } from "@/app/components/FarmDetailClient";
import { getFarmDetailData } from "@/db/queries/farmDetail";

export const dynamic = "force-dynamic";

export default async function FarmDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ league?: string }>;
}) {
  const { id } = await params;
  const { league } = await searchParams;

  const strategyId = decodeURIComponent(id);
  const initialData = getFarmDetailData(strategyId, league);

  if (!initialData) {
    notFound();
  }

  return <FarmDetailClient initialData={initialData} />;
}
