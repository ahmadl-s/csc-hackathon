CREATE TABLE recorded_demo_scans (
  repository text NOT NULL,
  commit_sha text NOT NULL CHECK (commit_sha ~ '^[0-9a-f]{40}$'),
  record jsonb NOT NULL,
  PRIMARY KEY (repository, commit_sha)
);

CREATE TABLE recorded_demo_diffs (
  repository text NOT NULL,
  baseline_sha text NOT NULL,
  compared_sha text NOT NULL,
  diff jsonb NOT NULL,
  PRIMARY KEY (repository, baseline_sha, compared_sha),
  FOREIGN KEY (repository, baseline_sha) REFERENCES recorded_demo_scans (repository, commit_sha),
  FOREIGN KEY (repository, compared_sha) REFERENCES recorded_demo_scans (repository, commit_sha)
);

REVOKE ALL ON recorded_demo_scans, recorded_demo_diffs FROM PUBLIC;
