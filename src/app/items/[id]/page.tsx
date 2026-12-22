import { notFound } from "next/navigation";
import { ItemDetailClient } from "@/app/components/ItemDetailClient";
import { getItemDetailData } from "@/db/queries/itemDetail";

export const dynamic = "force-dynamic";

export default async function ItemDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ league?: string; range?: string }>;
}) {
  const { id } = await params;
  const { league, range } = await searchParams;

  const itemId = decodeURIComponent(id);
  const initialData = getItemDetailData(itemId, league, range);

  if (!initialData) {
    notFound();
  }

  return <ItemDetailClient initialData={initialData} />;
}
