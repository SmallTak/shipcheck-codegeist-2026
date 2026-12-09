// ShipCheck — pure, deterministic release-readiness scoring.
// No Atlassian imports here: this module is unit-tested offline with
// `node --test` and shared by the Forge resolver and the Rovo actions.

export const STALE_DAYS = 14;

// A Jira statusCategory key of "done" means the issue is finished.
export function isDone(issue) {
  return issue?.fields?.status?.statusCategory?.key === 'done';
}

function daysBetween(a, b) {
  return Math.floor((b - a) / (1000 * 60 * 60 * 24));
}

// An issue is "blocked" when an open issue links to it with a "blocks"
// link type (either direction: "is blocked by" / "blocks") and the
// linked issue is not done.
export function blockedBy(issue) {
  const links = issue?.fields?.issuelinks ?? [];
  const blockers = [];
  for (const link of links) {
    const type = (link?.type?.name ?? '').toLowerCase();
    if (!type.includes('block')) continue;
    const other = link.outwardIssue ?? link.inwardIssue;
    if (!other) continue;
    const otherDone = other?.fields?.status?.statusCategory?.key === 'done';
    if (!otherDone) blockers.push(other.key);
  }
  return blockers;
}

export function isOverdue(issue, now) {
  if (isDone(issue)) return false;
  const due = issue?.fields?.duedate;
  if (!due) return false;
  return new Date(due) < now;
}

export function isStale(issue, now) {
  if (isDone(issue)) return false;
  const updated = issue?.fields?.updated;
  if (!updated) return false;
  return daysBetween(new Date(updated), now) > STALE_DAYS;
}

function verdictFor(score) {
  if (score >= 85) return { label: 'Ready to ship', tone: 'success' };
  if (score >= 65) return { label: 'Almost ready', tone: 'info' };
  if (score >= 40) return { label: 'At risk', tone: 'warning' };
  return { label: 'Not ready', tone: 'danger' };
}

// Compute a 0-100 readiness score for a set of Jira issues in one version.
//   completion: up to 50 pts, proportional to % done
//   blockers:   up to 20 pts, -8 per open blocking issue
//   hygiene:    up to 30 pts, -2 unassigned, -3 overdue, -1 stale (open only)
export function computeReadiness(issues, now = new Date()) {
  const total = issues.length;
  const doneIssues = issues.filter(isDone);
  const openIssues = issues.filter((i) => !isDone(i));
  const done = doneIssues.length;
  const open = openIssues.length;

  if (total === 0) {
    return {
      total, done, open, donePct: 0, score: null,
      verdict: { label: 'No issues in this version', tone: 'info' },
      breakdown: { completion: 0, blockers: 0, hygiene: 0 },
      risks: [{ severity: 'low', title: 'Version is empty', detail: 'No issues are assigned to this version yet.' }],
      blockers: [], unassigned: [], overdue: [], stale: [], loadByAssignee: [],
    };
  }

  const blockers = [];
  const unassigned = [];
  const overdue = [];
  const stale = [];
  for (const issue of openIssues) {
    const by = blockedBy(issue);
    if (by.length > 0) blockers.push({ key: issue.key, summary: issue.fields?.summary, blockedBy: by });
    if (!issue.fields?.assignee) unassigned.push({ key: issue.key, summary: issue.fields?.summary });
    if (isOverdue(issue, now)) overdue.push({ key: issue.key, summary: issue.fields?.summary, duedate: issue.fields.duedate });
    if (isStale(issue, now)) stale.push({ key: issue.key, summary: issue.fields?.summary, updated: issue.fields?.updated });
  }

  const donePct = Math.round((done / total) * 100);
  const completion = Math.round(50 * (done / total));
  const blockerPts = Math.max(0, 20 - 8 * blockers.length);
  const hygiene = Math.max(0, 30 - 2 * unassigned.length - 3 * overdue.length - 1 * stale.length);
  const score = Math.min(100, completion + blockerPts + hygiene);

  // Workload concentration: one person holding a large share of open work.
  const load = new Map();
  for (const issue of openIssues) {
    const name = issue.fields?.assignee?.displayName ?? 'Unassigned';
    load.set(name, (load.get(name) ?? 0) + 1);
  }
  const loadByAssignee = [...load.entries()]
    .map(([name, openCount]) => ({ name, open: openCount }))
    .sort((a, b) => b.open - a.open);

  const risks = [];
  for (const b of blockers) {
    risks.push({ severity: 'high', title: `${b.key} is blocked`, detail: `Blocked by ${b.blockedBy.join(', ')} — still open.`, keys: [b.key, ...b.blockedBy] });
  }
  for (const o of overdue) {
    risks.push({ severity: 'high', title: `${o.key} is overdue`, detail: `Due ${o.duedate}, still open.`, keys: [o.key] });
  }
  if (unassigned.length > 0) {
    risks.push({ severity: 'medium', title: `${unassigned.length} open issue(s) have no assignee`, detail: unassigned.map((u) => u.key).join(', '), keys: unassigned.map((u) => u.key) });
  }
  if (stale.length > 0) {
    risks.push({ severity: 'medium', title: `${stale.length} open issue(s) untouched for ${STALE_DAYS}+ days`, detail: stale.map((s) => s.key).join(', '), keys: stale.map((s) => s.key) });
  }
  if (open > 0 && loadByAssignee.length > 0 && loadByAssignee[0].name !== 'Unassigned'
      && loadByAssignee[0].open / open > 0.4 && loadByAssignee[0].open >= 3) {
    risks.push({ severity: 'medium', title: `Work is concentrated on ${loadByAssignee[0].name}`, detail: `${loadByAssignee[0].open} of ${open} open issues — a single-person bottleneck.`, keys: [] });
  }
  if (risks.length === 0) {
    risks.push({ severity: 'low', title: 'No risks found', detail: 'No blockers, overdue, unassigned or stale issues in this version.' });
  }

  return {
    total, done, open, donePct, score,
    verdict: verdictFor(score),
    breakdown: { completion, blockers: blockerPts, hygiene },
    risks, blockers, unassigned, overdue, stale, loadByAssignee,
  };
}

// One-issue context for the issue panel and the Rovo agent: what is
// blocking this issue, what else is in the same version, and the single
// most useful next step.
export function issueContext(issue, siblings = [], now = new Date()) {
  const key = issue.key;
  const summary = issue.fields?.summary ?? '';
  const status = issue.fields?.status?.name ?? 'Unknown';
  const blockers = blockedBy(issue);
  const versionNames = (issue.fields?.fixVersions ?? []).map((v) => v.name);
  const siblingsInVersion = siblings
    .filter((s) => s.key !== key)
    .map((s) => ({ key: s.key, summary: s.fields?.summary, status: s.fields?.status?.name, done: isDone(s) }));
  const stale = isStale(issue, now);
  const overdue = isOverdue(issue, now);
  const unassigned = !issue.fields?.assignee;

  let nextStep = 'Nothing blocking — keep it moving.';
  if (blockers.length > 0) nextStep = `Unblock first: ${blockers.join(', ')} still open. Chase the owner of ${blockers[0]}.`;
  else if (overdue) nextStep = `Overdue since ${issue.fields.duedate} — re-plan the due date or split the work.`;
  else if (unassigned) nextStep = 'Assign an owner — unassigned work is invisible work.';
  else if (stale) nextStep = `No update for ${STALE_DAYS}+ days — ask for a status update or close it.`;

  return { key, summary, status, done: isDone(issue), blockers, versionNames, siblingsInVersion, stale, overdue, unassigned, nextStep };
}
