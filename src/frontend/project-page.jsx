// ShipCheck project page (UI Kit, native render).
// Pick a fixVersion, see a 0-100 readiness score, the verdict, and the
// ranked risks — all computed from live Jira data by the resolver.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, Heading, Inline, List, ListItem, Lozenge,
  SectionMessage, Stack, Text, Textfield,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { useProductContext } from '@forge/react';

const TONE_TO_LOZENGE = { success: 'success', info: 'inprogress', warning: 'moved', danger: 'removed' };
const SEVERITY_TO_MESSAGE = { high: 'error', medium: 'warning', low: 'information' };

function App() {
  const context = useProductContext();
  const contextProjectKey = context?.extension?.project?.key ?? '';
  const [projectKey, setProjectKey] = useState(contextProjectKey);
  const [versions, setVersions] = useState(null);
  const [versionName, setVersionName] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { if (contextProjectKey) setProjectKey(contextProjectKey); }, [contextProjectKey]);

  async function loadVersions(key) {
    setError('');
    setLoading(true);
    try {
      const list = await invoke('getVersions', { projectKey: key });
      setVersions(list);
      const unreleased = list.find((v) => !v.released);
      if (unreleased) setVersionName(unreleased.name);
    } catch (e) { setError(`Could not load versions: ${e.message}`); }
    setLoading(false);
  }

  async function checkReadiness(key, version) {
    if (!key || !version) return;
    setError('');
    setLoading(true);
    try {
      const result = await invoke('getReadiness', { projectKey: key, versionName: version });
      setReport(result);
    } catch (e) { setError(`Could not compute readiness: ${e.message}`); }
    setLoading(false);
  }

  useEffect(() => { if (projectKey) loadVersions(projectKey); }, [projectKey]);

  const readiness = report?.readiness;

  return (
    <Stack space="space.200">
      <Heading size="large">ShipCheck — Release readiness</Heading>
      <Text>Can we ship this version? Score and risks computed from your live Jira context — done work, blockers, overdue, unassigned and stale issues.</Text>

      <Inline space="space.100" alignBlock="end">
        <Textfield label="Project key" value={projectKey} onChange={(e) => setProjectKey(e.target.value.toUpperCase())} />
        <Button appearance="primary" onClick={() => loadVersions(projectKey)} isDisabled={loading}>Load versions</Button>
      </Inline>

      {versions && versions.length > 0 && (
        <Box>
          <Text>Versions:</Text>
          <Inline space="space.100" shouldWrap>
            {versions.map((v) => (
              <Button key={v.id} appearance={v.name === versionName ? 'primary' : 'default'} onClick={() => { setVersionName(v.name); checkReadiness(projectKey, v.name); }}>
                {v.name}{v.released ? ' ✓' : ''}
              </Button>
            ))}
          </Inline>
        </Box>
      )}
      {versions && versions.length === 0 && <Text>No versions found for this project. Create a fixVersion in Jira first.</Text>}

      {versionName && (
        <Inline space="space.100" alignBlock="end">
          <Textfield label="Version" value={versionName} onChange={(e) => setVersionName(e.target.value)} />
          <Button appearance="primary" onClick={() => checkReadiness(projectKey, versionName)} isDisabled={loading}>
            {loading ? 'Checking…' : 'Check readiness'}
          </Button>
        </Inline>
      )}

      {error && <SectionMessage title="Something went wrong" appearance="error"><Text>{error}</Text></SectionMessage>}

      {readiness && (
        <Stack space="space.200">
          <Inline space="space.200" alignBlock="center">
            <Heading size="xlarge">{readiness.score === null ? '—' : `${readiness.score}/100`}</Heading>
            <Lozenge appearance={TONE_TO_LOZENGE[readiness.verdict.tone] ?? 'default'}>{readiness.verdict.label}</Lozenge>
          </Inline>
          <Text>
            {readiness.done} of {readiness.total} issues done ({readiness.donePct}%) ·{' '}
            Completion {readiness.breakdown.completion}/50 · Blockers {readiness.breakdown.blockers}/20 · Hygiene {readiness.breakdown.hygiene}/30
          </Text>

          <Heading size="medium">Risks — fix these first</Heading>
          {readiness.risks.map((risk, i) => (
            <SectionMessage key={i} title={risk.title} appearance={SEVERITY_TO_MESSAGE[risk.severity] ?? 'information'}>
              <Text>{risk.detail}</Text>
            </SectionMessage>
          ))}

          {readiness.loadByAssignee.length > 0 && (
            <Box>
              <Heading size="medium">Open work by person</Heading>
              <List>
                {readiness.loadByAssignee.map((row) => (
                  <ListItem key={row.name}>{row.name}: {row.open} open</ListItem>
                ))}
              </List>
            </Box>
          )}
          <Text>Ask the ShipCheck Agent in Rovo Chat: “Is {versionName} ready to ship?” — it uses the same live data.</Text>
        </Stack>
      )}
    </Stack>
  );
}

ForgeReconciler.render(<App />);
