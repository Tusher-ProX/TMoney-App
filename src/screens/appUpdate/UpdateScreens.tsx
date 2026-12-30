import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chips, Page, Sheet, styles } from '../../components/ui';
import { colors } from '../../components/theme';
import {
  updater,
  useSettingsSheet,
  useUpdate,
} from '../../store/appUpdateStore';
import { UpdateContent } from './UpdateContent';

/** Replaces every financial screen while a mandatory update is in force. Data is left untouched. */
export function MandatoryUpdateScreen() {
  const insets = useSafeAreaInsets();
  const { mandatory } = useUpdate();
  return (
    <View
      style={[
        local.screen,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <Page>
        <Text style={styles.title}>Update required</Text>
        <Text style={styles.text}>
          This version has a critical problem that is fixed in a newer one.
          Version {mandatory?.minimumSupportedVersion} or later is required.
          Your data stays on this phone.
        </Text>
        <UpdateContent mandatory />
      </Page>
    </View>
  );
}

export function UpdateDialog() {
  const snap = useUpdate();
  if (!snap.dialog) {
    return null;
  }
  const close = () =>
    snap.state === 'updateAvailable' ? updater.later() : updater.closeDialog();
  return (
    <Sheet title="App update" visible onClose={close}>
      <UpdateContent mandatory={false} />
    </Sheet>
  );
}

export function SettingsSheet() {
  const snap = useUpdate();
  const { open, setOpen } = useSettingsSheet();
  if (!open || snap.dialog) {
    return null;
  }
  const status =
    snap.state === 'checking'
      ? 'Checking…'
      : snap.message ||
        (snap.info
          ? `Version ${snap.info.version} is available.`
          : 'Not checked in this session.');
  return (
    <Sheet title="Settings" visible onClose={() => setOpen(false)}>
      <Card title="App Update">
        <Text style={styles.text}>
          Current version: {snap.installed?.version ?? '—'}
        </Text>
        <Text style={snap.error ? styles.dangerText : styles.text}>
          {status}
        </Text>
        <Text style={styles.muted}>
          Last successful check:{' '}
          {snap.lastSuccessfulCheck
            ? new Date(snap.lastSuccessfulCheck).toLocaleString()
            : 'never'}
        </Text>
        <Button
          label="Check for Updates"
          disabled={snap.state === 'checking'}
          onPress={() => updater.check(true)}
        />
        {snap.info ? (
          <Button
            kind="secondary"
            label="View update"
            onPress={() => updater.showDialog()}
          />
        ) : null}
        <Text style={styles.label}>Allow APK downloads using Mobile Data</Text>
        <Chips
          options={[
            { value: 'off', label: 'Off' },
            { value: 'on', label: 'On' },
          ]}
          value={snap.allowMobileData ? 'on' : 'off'}
          onChange={value => updater.setAllowMobileData(value === 'on')}
        />
      </Card>
    </Sheet>
  );
}

const local = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
});
