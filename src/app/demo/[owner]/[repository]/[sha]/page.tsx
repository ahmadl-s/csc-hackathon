import { notFound } from "next/navigation";
import { Brand } from "@/components/brand";
import { ScanReview } from "@/components/scan-review";
import { demoCommitRole, type DemoIdentifiers } from "@/lib/demo-pins";
import { readRecordedScan } from "@/lib/recorded-scans";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<DemoIdentifiers> }) {
  const role = demoCommitRole(await params);
  return { title: role === "baseline" ? "Baseline" : role === "compared" ? "Compared commit" : "Scan unavailable" };
}

export default async function ScanPage({ params }: { params: Promise<DemoIdentifiers> }) {
  const scan = await readRecordedScan(await params);
  if (!scan) notFound();

  return (
    <>
      <header className="site-header"><div className="page-width"><Brand homeLink /></div></header>
      <ScanReview scan={scan} />
    </>
  );
}
