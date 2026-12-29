import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useApp } from '../app/AppContext';
import { Button, Card, Chips, Page, styles } from '../components/ui';
import { BackupScope, ImportMode } from '../domain/types';
import { ImportPreview } from '../services/backupService';
import {
  exportToFile,
  pickJsonFile,
  readSafetySnapshot,
} from '../services/files';
import { useQuery } from '../store/useApp';
import {
  currentUser,
  firebaseAvailable,
  signInWithGoogle,
  signOutGoogle,
} from '../sync/firebaseBackup';
import { BackupMode, NetworkPolicy } from '../sync/policyEngine';

const SCOPES = [
  { value: 'feature1', label: 'Feature 1' },
  { value: 'feature2', label: 'Feature 2' },
  { value: 'all', label: 'All' },
] as const;
const SCOPE_NAME = {
  feature1: 'Feature 1 (Money Received)',
  feature2: 'Feature 2 (Cash Flow, Loans, Daily Plan)',
  all: 'All data',
};
const ENTITY_NAME: Record<string, string> = {
  receivedRecords: 'Received records',
  cashTransactions: 'Cash transactions',
  loans: 'Loans',
  loanEntries: 'Loan entries',
  dailyEstimates: 'Estimates',
  dropdownOptions: 'Options',
};

export function BackupScreen() {
  const { backup, engine } = useApp();
  const [scope, setScope] = useState<BackupScope>('all');
  const [pending, setPending] = useState<{
    content: string;
    preview: ImportPreview;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const cloud = firebaseAvailable();
  const user = currentUser();
  const data = useQuery(
    async () => ({
      settings: await engine.settings(),
      status: await engine.status(scope),
    }),
    [scope],
  );

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      Alert.alert('Not completed', (error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const show = async (content: string, mode: ImportMode) =>
    setPending({ content, preview: await backup.preview(content, mode) });

  const apply = () =>
    run(async () => {
      const { content, preview } = pending!;
      await engine.restore(content, preview.mode);
      setPending(null);
      Alert.alert('Done', `${SCOPE_NAME[preview.scope]} restored.`);
    });

  return (
    <Page>
      <Text style={styles.title}>Backup & restore</Text>
      <Text style={styles.cardTitle}>What to back up or export</Text>
      <Chips options={SCOPES} value={scope} onChange={setScope} />
      <Text style={styles.muted}>{SCOPE_NAME[scope]}</Text>

      {pending ? (
        <Card title={`Preview: ${SCOPE_NAME[pending.preview.scope]}`}>
          <Chips
            options={[
              { value: 'merge', label: 'Merge (safe)' },
              { value: 'replace', label: 'Replace' },
            ]}
            value={pending.preview.mode}
            onChange={mode => run(() => show(pending.content, mode))}
          />
          {Object.entries(pending.preview.entities).map(([key, e]) => (
            <Text key={key} style={styles.text}>
              {ENTITY_NAME[key]}: {e.inFile} in file · add {e.add} · update{' '}
              {e.update} · remove {e.remove}
            </Text>
          ))}
          {pending.preview.mode === 'replace' ? (
            <Text style={styles.warning}>
              Replace deletes current {SCOPE_NAME[pending.preview.scope]} first.
              A safety copy is saved on this phone.
            </Text>
          ) : null}
          <Button label="Confirm import" onPress={apply} disabled={busy} />
          <Button
            kind="secondary"
            label="Cancel"
            onPress={() => setPending(null)}
          />
        </Card>
      ) : null}

      <Card title="JSON file (works offline)">
        <Button
          label="Export to file"
          disabled={busy}
          onPress={() =>
            run(async () => {
              const name = `tmoney-${scope}-${new Date()
                .toISOString()
                .slice(0, 10)}.json`;
              if (await exportToFile(name, await backup.exportJson(scope))) {
                Alert.alert(
                  'Exported',
                  'Keep this file somewhere safe. It is not encrypted.',
                );
              }
            })
          }
        />
        <Button
          kind="secondary"
          label="Import from file"
          disabled={busy}
          onPress={() =>
            run(async () => {
              const content = await pickJsonFile();
              if (content !== null) {
                await show(content, 'merge');
              }
            })
          }
        />
        <Button
          kind="secondary"
          label="Open last safety copy"
          disabled={busy}
          onPress={() =>
            run(async () => {
              const content = await readSafetySnapshot(scope);
              if (content === null) {
                Alert.alert(
                  'No safety copy',
                  'A copy is created when you use Replace.',
                );
              } else {
                await show(content, 'replace');
              }
            })
          }
        />
      </Card>

      <Card title="Google cloud backup">
        {!cloud ? (
          <Text style={styles.muted}>
            Cloud backup is not set up in this build. Use the JSON file above.
          </Text>
        ) : !user ? (
          <Button
            label="Sign in with Google"
            disabled={busy}
            onPress={() => run(signInWithGoogle)}
          />
        ) : (
          <View style={styles.stack}>
            <Text style={styles.text}>{user.email}</Text>
            <Text style={styles.muted}>
              Last successful backup:{' '}
              {data?.status.lastSuccess
                ? new Date(data.status.lastSuccess).toLocaleString()
                : 'never'}
              {data?.status.pending ? ' · pending' : ''}
            </Text>
            {data?.status.error ? (
              <Text style={styles.error}>{data.status.error}</Text>
            ) : null}
            <Button
              label={data?.status.error ? 'Retry backup' : 'Back up now'}
              disabled={busy}
              onPress={() =>
                run(async () => {
                  await engine.run(scope);
                  Alert.alert('Backed up', SCOPE_NAME[scope]);
                })
              }
            />
            <Button
              kind="secondary"
              label="Restore from cloud"
              disabled={busy}
              onPress={() =>
                run(async () => show(await engine.fetch(scope), 'merge'))
              }
            />
            <Button
              kind="secondary"
              label="Sign out"
              onPress={() => run(signOutGoogle)}
            />
          </View>
        )}
      </Card>

      {cloud && data ? (
        <Card title="Automatic backup">
          <Chips<BackupMode>
            options={[
              { value: 'manual', label: 'Manual' },
              { value: 'on_change', label: 'On change' },
              { value: 'daily', label: 'Daily' },
            ]}
            value={data.settings.mode}
            onChange={mode =>
              run(() => engine.saveSettings({ ...data.settings, mode }))
            }
          />
          <Text style={styles.label}>Network</Text>
          <Chips<NetworkPolicy>
            options={[
              { value: 'wifi_only', label: 'Wi-Fi only' },
              { value: 'any_network', label: 'Any internet' },
            ]}
            value={data.settings.network}
            onChange={network =>
              run(() => engine.saveSettings({ ...data.settings, network }))
            }
          />
          <Text style={styles.label}>What is backed up automatically</Text>
          <Chips<BackupScope>
            options={SCOPES}
            value={data.settings.autoScope}
            onChange={autoScope =>
              run(() => engine.saveSettings({ ...data.settings, autoScope }))
            }
          />
        </Card>
      ) : null}
    </Page>
  );
}
