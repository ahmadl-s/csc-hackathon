import pins from "../../db/fixtures/pins.json" with { type: "json" };

export const demoRepository = `${pins.owner}/${pins.repository}`;
export const demoRepositoryUrl = `https://github.com/${demoRepository}`;
export const baselineHref = `/demo/${demoRepository}/${pins.baseline}`;

export const comparedHref = `/demo/${demoRepository}/${pins.compared}`;
export const compareHref = `/demo/${demoRepository}/compare`;
export const demoPins = pins;

export type DemoIdentifiers = { owner: string; repository: string; sha: string };

export function demoCommitRole({ owner, repository, sha }: DemoIdentifiers) {
  if (owner !== pins.owner || repository !== pins.repository) return null;
  if (sha === pins.baseline) return "baseline";
  if (sha === pins.compared) return "compared";
  return null;
}

export function sourceHref(sha: string, path: string, line: number) {
  return `${demoRepositoryUrl}/blob/${sha}/${pins.directory}/${path}#L${line}`;
}

export function advisoryHref(advisory: string) {
  return `https://github.com/advisories/${advisory}`;
}
