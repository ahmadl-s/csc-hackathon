import { notFound } from "next/navigation";
import { Brand } from "@/components/brand";
import { ComparisonReview } from "@/components/comparison-review";
import { baselineHref, comparedHref, demoPins } from "@/lib/demo-pins";
import { readRecordedPair } from "@/lib/recorded-scans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Compare commits" };

export default async function ComparePage({ params }: { params: Promise<{ owner: string; repository: string }> }) {
  const { owner, repository } = await params;
  if (owner !== demoPins.owner || repository !== demoPins.repository) notFound();

  const { baseline, compared, diff } = await readRecordedPair();
  return (
    <>
      <header className="site-header"><div className="page-width"><Brand homeLink /></div></header>
      <ComparisonReview baseline={baseline} compared={compared} diff={diff} baselineHref={baselineHref} comparedHref={comparedHref} />
    </>
  );
}
