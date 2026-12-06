import { demoRepository, type DemoIdentifiers } from "@/lib/demo-pins";
import { readRecordedScan } from "@/lib/recorded-scans";

export async function GET(_request: Request, { params }: { params: Promise<DemoIdentifiers> }) {
  try {
    const scan = await readRecordedScan(await params);
    if (!scan) return Response.json({ error: "Recorded demo scan not found." }, { status: 404 });

    return Response.json({ repository: demoRepository, label: "Recorded demo scan", ...scan });
  } catch {
    return Response.json({ error: "The recorded demo scan is unavailable." }, { status: 503 });
  }
}
