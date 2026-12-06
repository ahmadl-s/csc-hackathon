import { jsonb, pgTable, text } from "drizzle-orm/pg-core";

export const recordedDemoScans = pgTable("recorded_demo_scans", {
  repository: text().notNull(),
  commitSha: text("commit_sha").notNull(),
  record: jsonb().notNull(),
});

export const recordedDemoDiffs = pgTable("recorded_demo_diffs", {
  repository: text().notNull(),
  baselineSha: text("baseline_sha").notNull(),
  comparedSha: text("compared_sha").notNull(),
  diff: jsonb().notNull(),
});
