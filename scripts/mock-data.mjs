// Sample Jira-shaped issues for the offline demo (scripts/demo-readiness.mjs).
// Mirrors what GET /rest/api/3/search/jql returns for a version with a
// realistic mix: done work, one blocked issue, one overdue, one unassigned,
// one stale, and work concentrated on one person.
export const SAMPLE_ISSUES = [
  { key: 'WEB-101', fields: { summary: 'Checkout page redesign', status: { name: 'Done', statusCategory: { key: 'done' } }, assignee: { displayName: 'Ada' }, duedate: '2026-12-01', updated: '2026-12-05T09:00:00.000Z', fixVersions: [{ name: '1.0' }], issuelinks: [] } },
  { key: 'WEB-102', fields: { summary: 'Payment webhook retry', status: { name: 'Done', statusCategory: { key: 'done' } }, assignee: { displayName: 'Bo' }, duedate: '2026-12-02', updated: '2026-12-04T09:00:00.000Z', fixVersions: [{ name: '1.0' }], issuelinks: [] } },
  { key: 'WEB-103', fields: { summary: 'Add Apple Pay', status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } }, assignee: { displayName: 'Ada' }, duedate: '2026-12-20', updated: '2026-12-06T09:00:00.000Z', fixVersions: [{ name: '1.0' }], issuelinks: [] } },
  { key: 'WEB-104', fields: { summary: 'Fix cart total rounding', status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } }, assignee: { displayName: 'Ada' }, duedate: '2026-12-03', updated: '2026-12-06T09:00:00.000Z', fixVersions: [{ name: '1.0' }], issuelinks: [] } },
  { key: 'WEB-105', fields: { summary: 'Migrate to new tax API', status: { name: 'To Do', statusCategory: { key: 'new' } }, assignee: { displayName: 'Ada' }, duedate: '2026-12-18', updated: '2026-12-06T09:00:00.000Z', fixVersions: [{ name: '1.0' }], issuelinks: [{ type: { name: 'Blocks' }, outwardIssue: { key: 'WEB-106', fields: { status: { statusCategory: { key: 'new' } } } } }] } },
  { key: 'WEB-106', fields: { summary: 'Tax API credentials', status: { name: 'To Do', statusCategory: { key: 'new' } }, assignee: null, duedate: '2026-12-10', updated: '2026-11-15T09:00:00.000Z', fixVersions: [{ name: '1.0' }], issuelinks: [] } },
  { key: 'WEB-107', fields: { summary: 'Update privacy copy', status: { name: 'To Do', statusCategory: { key: 'new' } }, assignee: { displayName: 'Cy' }, duedate: null, updated: '2026-11-20T09:00:00.000Z', fixVersions: [{ name: '1.0' }], issuelinks: [] } },
];
