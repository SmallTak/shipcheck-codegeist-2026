// ShipCheck issue panel (UI Kit, native render).
// On any Jira issue: what is blocking it, what else is in the same
// version, and the single most useful next step.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Heading, List, ListItem, SectionMessage, Stack, Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { useProductContext } from '@forge/react';

function App() {
  const context = useProductContext();
  const issueKey = context?.extension?.issue?.key ?? '';
  const [ctx, setCtx] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!issueKey) return;
    invoke('getIssueContext', { issueKey })
      .then(setCtx)
      .catch((e) => setError(e.message));
  }, [issueKey]);

  if (!issueKey) return <Text>Open this panel from a Jira issue to see its ShipCheck context.</Text>;
  if (error) return <SectionMessage title="Could not load context" appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!ctx) return <Text>Loading ShipCheck context…</Text>;

  return (
    <Stack space="space.200">
      <Heading size="medium">{ctx.key}: {ctx.summary}</Heading>
      <Text>Status: {ctx.status}{ctx.versionNames.length > 0 ? ` · Version: ${ctx.versionNames.join(', ')}` : ''}</Text>

      {ctx.blockers.length > 0 && (
        <SectionMessage title={`Blocked by ${ctx.blockers.join(', ')}`} appearance="error">
          <Text>These issues are still open. Unblock them before this issue can move.</Text>
        </SectionMessage>
      )}
      {ctx.overdue && (
        <SectionMessage title="Overdue" appearance="warning"><Text>This issue is past its due date.</Text></SectionMessage>
      )}
      {ctx.unassigned && (
        <SectionMessage title="No assignee" appearance="warning"><Text>Unassigned work is invisible work — give it an owner.</Text></SectionMessage>
      )}
      {ctx.stale && (
        <SectionMessage title="Stale — no update for 14+ days" appearance="warning"><Text>Ask for a status update or close it.</Text></SectionMessage>
      )}

      <SectionMessage title="Next step" appearance="information"><Text>{ctx.nextStep}</Text></SectionMessage>

      {ctx.siblingsInVersion.length > 0 && (
        <Stack space="space.100">
          <Heading size="small">Others in this version ({ctx.siblingsInVersion.length})</Heading>
          <List>
            {ctx.siblingsInVersion.slice(0, 8).map((s) => (
              <ListItem key={s.key}>{s.key} — {s.summary} [{s.status}]</ListItem>
            ))}
          </List>
        </Stack>
      )}
    </Stack>
  );
}

ForgeReconciler.render(<App />);
