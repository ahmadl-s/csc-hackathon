import "server-only";
import { and, eq } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import { demoCommitRole, demoPins, demoRepository, type DemoIdentifiers } from "./demo-pins";
import { redactedDiffSchema, scanSchema } from "./demo-record";
import { recordedDemoDiffs, recordedDemoScans } from "./demo-tables";

let db: NodePgDatabase | undefined;

function database() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error();
  if (!db) {
    const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5_000, max: 2 });
    pool.on("error", () => console.error("An idle recorded demo database connection was lost."));
    db = drizzle(pool);
  }
  return db;
}

const unavailable = () => new Error("The recorded demo scan is unavailable.");

export async function readRecordedScan(identifiers: DemoIdentifiers) {
  const role = demoCommitRole(identifiers);
  if (!role) return null;

  try {
    const [row] = await database().select({ record: recordedDemoScans.record }).from(recordedDemoScans).where(and(
      eq(recordedDemoScans.repository, demoRepository),
      eq(recordedDemoScans.commitSha, identifiers.sha),
    ));

    const result = scanSchema.safeParse(row?.record);
    if (result.success && result.data.sha === identifiers.sha && result.data.role === role) {
      return result.data;
    }
  } catch {
    throw unavailable();
  }
  throw unavailable();
}

/** Reads both Recorded demo scans and the prepared redacted diff for the pinned pair. */
export async function readRecordedPair() {
  const { owner, repository, baseline, compared } = demoPins;
  try {
    const [baselineScan, comparedScan] = await Promise.all([
      readRecordedScan({ owner, repository, sha: baseline }),
      readRecordedScan({ owner, repository, sha: compared }),
    ]);
    const [row] = await database().select({ diff: recordedDemoDiffs.diff }).from(recordedDemoDiffs).where(and(
      eq(recordedDemoDiffs.repository, demoRepository),
      eq(recordedDemoDiffs.baselineSha, baseline),
      eq(recordedDemoDiffs.comparedSha, compared),
    ));
    const diff = redactedDiffSchema.safeParse(row?.diff);
    if (baselineScan && comparedScan && diff.success && diff.data.from === baseline && diff.data.to === compared) {
      return { baseline: baselineScan, compared: comparedScan, diff: diff.data };
    }
  } catch {
    throw unavailable();
  }
  throw unavailable();
}
