import Link from "next/link";
import { Button } from "@/components/ui/button";
import { baselineHref } from "@/lib/demo-pins";

export default function NotFound() {
  return (
    <main className="page-width missing-page">
      <h1>Recorded demo scan not found</h1>
      <p>Open the Baseline to review the prepared commit.</p>
      <Button asChild><Link href={baselineHref} prefetch={false}>Open Baseline</Link></Button>
    </main>
  );
}
