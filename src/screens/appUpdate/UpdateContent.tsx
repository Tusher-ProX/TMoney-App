/** Renders the current updater state. Rules live in the coordinator, not here. */
import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { Button, Card, styles } from '../../components/ui';
import { colors } from '../../components/theme';
import {
  canDownload,
  NETWORK_LABEL,
  NetworkKind,
  toNetworkKind,
} from '../../domain/appUpdate/network';
import {
  updater,
  useSettingsSheet,
  useUpdate,
} from '../../store/appUpdateStore';

export const megabytes = (bytes: number) =>
  `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

function useNetworkKind(): NetworkKind | null {
  const [kind, setKind] = React.useState<NetworkKind | null>(null);
  useEffect(
    () =>
      NetInfo.addEventListener(s =>
        setKind(toNetworkKind(s.type, s.isConnected === true)),
      ),
    [],
  );
  return kind;
}

function Progress() {
  const { received, info } = useUpdate();
  const total = info?.apk.size ?? 1;
  const percent = Math.min(100, Math.floor((received / total) * 100));
  const network = useNetworkKind();
  return (
    <View style={styles.stack}>
      <Text style={styles.big}>{percent}%</Text>
      <View
        style={local.track}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Download progress"
        accessibilityValue={{ min: 0, max: 100, now: percent }}
      >
        <View style={[styles.bar, { width: `${percent}%` }]} />
      </View>
      <Text style={styles.muted}>
        {megabytes(received)} of {megabytes(total)}
        {network ? ` · ${NETWORK_LABEL[network]}` : ''}
      </Text>
      <Button
        kind="secondary"
        label="Cancel"
        onPress={() => updater.cancelDownload()}
      />
    </View>
  );
}

function Confirm({ mandatory }: { mandatory: boolean }) {
  const snap = useUpdate();
  const kind = useNetworkKind() ?? snap.network;
  const openSettings = useSettingsSheet(s => s.setOpen);
  const allowed = canDownload(kind, snap.allowMobileData, false);
  return (
    <View style={styles.stack}>
      <Card title="Download update">
        <Text style={styles.text}>Version {snap.info?.version}</Text>
        <Text style={styles.text}>
          Size: {megabytes(snap.info?.apk.size ?? 0)}
        </Text>
        <Text style={styles.text}>Network: {NETWORK_LABEL[kind]}</Text>
      </Card>
      {allowed ? (
        <Button label="Download" onPress={() => updater.startDownload()} />
      ) : kind === 'none' ? (
        <Text style={styles.warning}>
          No internet connection. Please try again later.
        </Text>
      ) : (
        <>
          <Text style={styles.warning}>
            Downloads over mobile data are turned off.
          </Text>
          <Button
            label="Allow Once"
            onPress={() => updater.startDownload(true)}
          />
          {mandatory ? (
            <Button
              kind="secondary"
              label="Always allow mobile data"
              onPress={() => updater.setAllowMobileData(true)}
            />
          ) : (
            <Button
              kind="secondary"
              label="Enable Mobile Data in Settings"
              onPress={() => {
                updater.closeDialog();
                openSettings(true);
              }}
            />
          )}
        </>
      )}
      {mandatory ? null : (
        <Button
          kind="secondary"
          label="Cancel"
          onPress={() => updater.closeDialog()}
        />
      )}
    </View>
  );
}

export function UpdateContent({ mandatory }: { mandatory: boolean }) {
  const snap = useUpdate();
  const version = snap.info?.version ?? snap.mandatory?.version;
  const notes = snap.info?.notes ?? snap.mandatory?.notes;

  switch (snap.state) {
    case 'checking':
      return <Text style={styles.text}>Checking for updates…</Text>;
    case 'awaitingConfirmation':
      return <Confirm mandatory={mandatory} />;
    case 'downloading':
      return <Progress />;
    case 'verifying':
      return (
        <Text style={styles.text}>
          Checking downloaded file, verifying integrity and package…
        </Text>
      );
    case 'verified':
    case 'installing':
      return (
        <View style={styles.stack}>
          <Text style={styles.text}>
            {snap.message || 'Follow the Android installer to finish.'}
          </Text>
          {snap.needsPermission ? (
            <Button
              label="Open Android settings"
              onPress={() => updater.openInstallSettings()}
            />
          ) : null}
          <Button
            label="Install Now"
            disabled={snap.state === 'installing'}
            onPress={() => updater.install()}
          />
          {mandatory ? null : (
            <Button
              kind="secondary"
              label="Cancel"
              onPress={() => updater.closeDialog()}
            />
          )}
        </View>
      );
    case 'completed':
      return <Text style={styles.text}>{snap.message}</Text>;
    default:
      return (
        <View style={styles.stack}>
          {snap.message ? (
            <Text style={snap.error ? styles.dangerText : styles.text}>
              {snap.message}
            </Text>
          ) : null}
          {version ? (
            <Card title={mandatory ? 'Required update' : 'Optional update'}>
              <Text style={styles.text}>
                Current version: {snap.installed?.version}
              </Text>
              <Text style={styles.rowTitle}>New version: {version}</Text>
              {snap.info ? (
                <Text style={styles.text}>
                  Size: {megabytes(snap.info.apk.size)}
                </Text>
              ) : null}
              {/* Release notes are untrusted: plain text only. */}
              <ScrollView style={local.notes} nestedScrollEnabled>
                <Text style={styles.muted}>{notes}</Text>
              </ScrollView>
            </Card>
          ) : null}
          {snap.info ? (
            <Button
              label={snap.error ? 'Retry' : 'Update Now'}
              onPress={() => updater.requestDownload()}
            />
          ) : (
            <Button label="Check again" onPress={() => updater.check(true)} />
          )}
          {!mandatory && snap.info ? (
            <Button
              kind="secondary"
              label="Later"
              onPress={() => updater.later()}
            />
          ) : null}
        </View>
      );
  }
}

const local = StyleSheet.create({
  track: { height: 5, backgroundColor: colors.border, borderRadius: 3 },
  notes: { maxHeight: 180 },
});
