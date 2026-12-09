// Unit tests for src/scoring.js — run offline with `npm test` (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeReadiness, issueContext, blockedBy } from '../src/scoring.js';

const NOW = new Date('2026-12-07T12:00:00Z');

function issue(key, overrides = {}) {
  return {
    key,
    fields: {
      summary: `Issue ${key}`,
      status: { name: 'To Do', statusCategory: { key: 'new' } },
      assignee: { displayName: 'Ada' },
      duedate: null,
      updated: '2026-12-06T10:00:00.000Z',
      fixVersions: [{ name: '1.0' }],
      issuelinks: [],
      ...overrides,
    },
  };
}
const doneIssue = (key) => issue(key, { status: { name: 'Done', statusCategory: { key: 'done' } } });

test('empty version reports no issues and a null score', () => {
  const r = computeReadiness([], NOW);
  assert.equal(r.score, null);
  assert.equal(r.total, 0);
  assert.equal(r.verdict.label, 'No issues in this version');
});

test('all done scores 100 and Ready to ship', () => {
  const r = computeReadiness([doneIssue('WEB-1'), doneIssue('WEB-2')], NOW);
  assert.equal(r.score, 100);
  assert.equal(r.verdict.label, 'Ready to ship');
  assert.equal(r.donePct, 100);
});

test('half done, no risks scores 75 (25 completion + 20 blockers + 30 hygiene)', () => {
  const r = computeReadiness([doneIssue('WEB-1'), issue('WEB-2')], NOW);
  assert.equal(r.score, 75);
  assert.equal(r.verdict.label, 'Almost ready');
});

test('an open blocker costs 8 points and raises a high-severity risk', () => {
  const blocker = issue('WEB-9', { status: { name: 'Done', statusCategory: { key: 'done' } } });
  const blocked = issue('WEB-2', {
    issuelinks: [{ type: { name: 'Blocks' }, outwardIssue: { key: 'WEB-3', fields: { status: { statusCategory: { key: 'new' } } } } }],
  });
  const r = computeReadiness([doneIssue('WEB-1'), blocked, blocker], NOW);
  assert.equal(r.blockers.length, 1);
  assert.equal(r.blockers[0].key, 'WEB-2');
  assert.equal(r.risks[0].severity, 'high');
  // completion 2/3 -> 33, blockers 20-8=12, hygiene 30 -> 75
  assert.equal(r.score, 75);
  assert.equal(r.verdict.label, 'Almost ready');
});

test('done blockers do not count as risks', () => {
  const blocked = issue('WEB-2', {
    issuelinks: [{ type: { name: 'Blocks' }, outwardIssue: { key: 'WEB-3', fields: { status: { statusCategory: { key: 'done' } } } } }],
  });
  assert.deepEqual(blockedBy(blocked), []);
});

test('overdue and unassigned issues lower hygiene and appear as risks', () => {
  const r = computeReadiness([
    doneIssue('WEB-1'),
    issue('WEB-2', { duedate: '2026-12-01', assignee: null }),
  ], NOW);
  assert.equal(r.overdue.length, 1);
  assert.equal(r.unassigned.length, 1);
  // completion 25, blockers 20, hygiene 30-2-3=25 -> 70
  assert.equal(r.score, 70);
});

test('stale means untouched for 14+ days', () => {
  const r = computeReadiness([issue('WEB-2', { updated: '2026-11-01T10:00:00.000Z' })], NOW);
  assert.equal(r.stale.length, 1);
  // completion 0, blockers 20, hygiene 29 -> 49
  assert.equal(r.score, 49);
  assert.equal(r.verdict.label, 'At risk');
});

test('workload concentration is flagged', () => {
  const issues = [doneIssue('WEB-0')];
  for (let i = 1; i <= 4; i++) issues.push(issue(`WEB-${i}`, { assignee: { displayName: 'Ada' } }));
  issues.push(issue('WEB-5', { assignee: { displayName: 'Bo' } }));
  const r = computeReadiness(issues, NOW);
  assert.ok(r.risks.some((x) => x.title.includes('concentrated on Ada')));
});

test('issueContext picks the blocker as the next step', () => {
  const blocked = issue('WEB-2', {
    issuelinks: [{ type: { name: 'Blocks' }, outwardIssue: { key: 'WEB-3', fields: { status: { statusCategory: { key: 'new' } } } } }],
  });
  const ctx = issueContext(blocked, [doneIssue('WEB-1'), issue('WEB-4')], NOW);
  assert.deepEqual(ctx.blockers, ['WEB-3']);
  assert.match(ctx.nextStep, /Unblock first/);
  assert.equal(ctx.siblingsInVersion.length, 2);
});
