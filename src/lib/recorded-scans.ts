import "server-only";
import { and, eq } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import { demoCommitRole, demoRepository, type DemoIdentifiers } from "./demo-pins";
import { scanSchema } from "./demo-record";
import { recordedDemoScans } from "./demo-tables";

let db: NodePgDatabase | undefined;

export async function readRecordedScan(identifiers: DemoIdentifiers) {
  const role = demoCommitRole(identifiers);
  if (!role) return null;

  try {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error();

    if (!db) {
      const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5_000, max: 2 });
      pool.on("error", () => console.error("An idle recorded demo database connection was lost."));
      db = drizzle(pool);
    }
    const [row] = await db.select({ record: recordedDemoScans.record }).from(recordedDemoScans).where(and(
      eq(recordedDemoScans.repository, demoRepository),
      eq(recordedDemoScans.commitSha, identifiers.sha),
    ));

    const result = scanSchema.safeParse(row?.record);
    if (result.success && result.data.sha === identifiers.sha && result.data.role === role) {
      return result.data;
    }
  } catch {
    throw new Error("The recorded demo scan is unavailable.");
  }
  throw new Error("The recorded demo scan is unavailable.");
}
