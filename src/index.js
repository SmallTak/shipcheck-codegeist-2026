// ShipCheck backend: UI Kit resolvers + Rovo agent actions.
// All Jira reads go through src/jira.js; all scoring through src/scoring.js
// (pure functions, unit-tested offline).

import Resolver from '@forge/resolver';
import { computeReadiness, issueContext } from './scoring.js';
import { getIssue, getVersionIssues, listVersions } from './jira.js';

function summarizeReadiness(projectKey, versionName, readiness) {
  const lines = [
    `Release readiness for ${projectKey} / ${versionName}: ${readiness.score ?? '—'}/100 — ${readiness.verdict.label}.`,
    `${readiness.done} of ${readiness.total} issues done (${readiness.donePct}%).`,
    `Breakdown: completion ${readiness.breakdown.completion}/50, blockers ${readiness.breakdown.blockers}/20, hygiene ${readiness.breakdown.hygiene}/30.`,
  ];
  for (const risk of readiness.risks) {
    lines.push(`[${risk.severity.toUpperCase()}] ${risk.title} — ${risk.detail}`);
  }
  return lines.join('\n');
}

async function buildReadiness(projectKey, versionName) {
  const issues = await getVersionIssues(projectKey, versionName);
  const readiness = computeReadiness(issues);
  return { projectKey, versionName, readiness, summary: summarizeReadiness(projectKey, versionName, readiness) };
}

// ---- UI Kit resolvers (called from the project page / issue panel) ----
const resolver = new Resolver();

resolver.define('getVersions', async ({ payload }) => {
  const versions = await listVersions(payload.projectKey);
  return (versions ?? []).map((v) => ({ id: v.id, name: v.name, released: !!v.released, releaseDate: v.releaseDate ?? null }));
});

resolver.define('getReadiness', async ({ payload }) => {
  const { projectKey, versionName } = payload;
  return buildReadiness(projectKey, versionName);
});

resolver.define('getIssueContext', async ({ payload }) => {
  const issue = await getIssue(payload.issueKey);
  const versionNames = (issue.fields?.fixVersions ?? []).map((v) => v.name);
  let siblings = [];
  if (versionNames.length > 0 && issue.fields?.project?.key) {
    siblings = await getVersionIssues(issue.fields.project.key, versionNames[0]);
  }
  return issueContext(issue, siblings);
});

export const handler = resolver.getDefinitions();

// ---- Rovo agent actions (invoked by the ShipCheck Agent) ----
// Each action returns a plain object; Rovo turns it into its answer.

export async function getReleaseReadiness(payload) {
  const { projectKey, versionName } = payload;
  const { readiness, summary } = await buildReadiness(projectKey, versionName);
  return { summary, score: readiness.score, verdict: readiness.verdict.label, done: readiness.done, total: readiness.total, risks: readiness.risks };
}

export async function getIssueContextAction(payload) {
  const issue = await getIssue(payload.issueKey);
  const versionNames = (issue.fields?.fixVersions ?? []).map((v) => v.name);
  let siblings = [];
  if (versionNames.length > 0 && issue.fields?.project?.key) {
    siblings = await getVersionIssues(issue.fields.project.key, versionNames[0]);
  }
  const ctx = issueContext(issue, siblings);
  return {
    ...ctx,
    summary: `${ctx.key}: ${ctx.summary} [${ctx.status}] — ${ctx.nextStep} ${ctx.siblingsInVersion.length} other issue(s) in version ${versionNames.join(', ') || 'none'}.`,
  };
}

export async function listReleaseBlockers(payload) {
  const { projectKey, versionName } = payload;
  const { readiness } = await buildReadiness(projectKey, versionName);
  if (readiness.blockers.length === 0 && readiness.overdue.length === 0) {
    return { summary: `No blockers or overdue issues in ${projectKey} / ${versionName}.`, blockers: [], overdue: [] };
  }
  const lines = [`Blockers in ${projectKey} / ${versionName}:`];
  for (const b of readiness.blockers) lines.push(`- ${b.key} (${b.summary}) blocked by ${b.blockedBy.join(', ')}`);
  for (const o of readiness.overdue) lines.push(`- ${o.key} (${o.summary}) overdue since ${o.duedate}`);
  return { summary: lines.join('\n'), blockers: readiness.blockers, overdue: readiness.overdue };
}
