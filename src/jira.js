// Jira Cloud REST access from Forge backend functions (asApp).
// Uses POST /rest/api/3/search/jql — the current JQL search endpoint
// (GET /rest/api/3/search is deprecated).
// NOTE: `route` is a template tag — only the interpolated values are
// URL-encoded, so every call site keeps the path literal static.

import api, { route } from '@forge/api';

const FIELDS = [
  'summary', 'status', 'assignee', 'priority', 'duedate', 'updated',
  'fixVersions', 'issuelinks', 'issuetype',
];

async function callJira(request) {
  const res = await request;
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Jira API ${res.status}: ${text.slice(0, 300)}`);
  }
  return res.json();
}

function jsonOptions(body) {
  return {
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  };
}

// Escape double quotes inside a JQL string literal.
export function jqlString(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

export async function searchIssues(jql, maxResults = 100) {
  const data = await callJira(api.asApp().requestJira(
    route`/rest/api/3/search/jql`,
    jsonOptions({ jql, maxResults, fields: FIELDS }),
  ));
  return data.issues ?? [];
}

export async function getIssue(key) {
  const fields = FIELDS.join(',');
  return callJira(api.asApp().requestJira(
    route`/rest/api/3/issue/${key}?fields=${fields}`,
  ));
}

export async function listVersions(projectKey) {
  return callJira(api.asApp().requestJira(
    route`/rest/api/3/project/${projectKey}/versions`,
  ));
}

export async function getVersionIssues(projectKey, versionName) {
  const jql = `project = ${projectKey} AND fixVersion = ${jqlString(versionName)} ORDER BY status ASC, priority DESC, updated DESC`;
  return searchIssues(jql);
}
