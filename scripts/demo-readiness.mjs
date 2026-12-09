// Offline demo: run the exact scoring the Forge resolver uses against
// sample Jira data — no Atlassian account needed.
// Usage: npm run demo   (or: node scripts/demo-readiness.mjs)
import { computeReadiness, issueContext } from '../src/scoring.js';
import { SAMPLE_ISSUES } from './mock-data.mjs';

const NOW = new Date('2026-12-07T12:00:00Z');
const r = computeReadiness(SAMPLE_ISSUES, NOW);

console.log('=== ShipCheck — release readiness (offline demo, project WEB / version 1.0) ===');
console.log(`Score: ${r.score}/100 — ${r.verdict.label}`);
console.log(`Done: ${r.done}/${r.total} (${r.donePct}%)`);
console.log(`Breakdown: completion ${r.breakdown.completion}/50, blockers ${r.breakdown.blockers}/20, hygiene ${r.breakdown.hygiene}/30`);
console.log('\nRisks (most severe first):');
for (const risk of r.risks) console.log(`  [${risk.severity.toUpperCase()}] ${risk.title} — ${risk.detail}`);
console.log('\nOpen work by person:');
for (const row of r.loadByAssignee) console.log(`  ${row.name}: ${row.open} open`);

const blocked = SAMPLE_ISSUES.find((i) => i.key === 'WEB-105');
console.log('\n--- Issue panel: WEB-105 ---');
console.log(JSON.stringify(issueContext(blocked, SAMPLE_ISSUES, NOW), null, 2));
