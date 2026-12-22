import { getPriceListData } from "@/db/queries/prices";
import { PriceTableClient } from "./components/PriceTableClient";
import { QuickGuide } from "./components/QuickGuide";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const initialData = getPriceListData();
  return (
    <>
      <QuickGuide pageKey="prices" />
      <PriceTableClient initialData={initialData} />
    </>
  );
}
