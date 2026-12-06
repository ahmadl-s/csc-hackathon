-- Adopt tables installed by the original seed when its migration is recorded.
DO $migration$
BEGIN
  IF to_regclass('public.recorded_demo_scans') IS NOT NULL
    OR to_regclass('public.recorded_demo_diffs') IS NOT NULL THEN
    IF to_regclass('public.recorded_demo_migrations') IS NULL THEN
      RAISE EXCEPTION 'Existing demo tables have no migration history';
    END IF;
    IF to_regclass('public.recorded_demo_scans') IS NULL
      OR to_regclass('public.recorded_demo_diffs') IS NULL
      OR NOT EXISTS (
        SELECT 1 FROM public.recorded_demo_migrations
        WHERE version = '001_recorded_demo.sql'
          AND checksum = '6c6c91604dbd762abd01a5a26cecdf7c4a1403263d2f99859a5a1598e06f5a9a'
      ) THEN
      RAISE EXCEPTION 'Existing demo tables do not match the original migration history';
    END IF;
  END IF;
END;
$migration$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS public.recorded_demo_scans (
  repository text NOT NULL,
  commit_sha text NOT NULL CHECK (commit_sha ~ '^[0-9a-f]{40}$'),
  record jsonb NOT NULL,
  PRIMARY KEY (repository, commit_sha)
);

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS public.recorded_demo_diffs (
  repository text NOT NULL,
  baseline_sha text NOT NULL,
  compared_sha text NOT NULL,
  diff jsonb NOT NULL,
  PRIMARY KEY (repository, baseline_sha, compared_sha),
  FOREIGN KEY (repository, baseline_sha) REFERENCES public.recorded_demo_scans (repository, commit_sha),
  FOREIGN KEY (repository, compared_sha) REFERENCES public.recorded_demo_scans (repository, commit_sha)
);

--> statement-breakpoint
REVOKE ALL ON public.recorded_demo_scans, public.recorded_demo_diffs FROM PUBLIC;
