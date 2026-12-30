import NetInfo from '@react-native-community/netinfo';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { AppContext } from './src/app/AppContext';
import { bootstrap } from './src/app/bootstrap';
import { colors } from './src/components/theme';
import { BackupScreen } from './src/screens/BackupScreen';
import { CashFlowScreen } from './src/screens/CashFlowScreen';
import { DailyPlanScreen } from './src/screens/DailyPlanScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoansScreen } from './src/screens/LoansScreen';
import { MoneyReceivedScreen } from './src/screens/MoneyReceivedScreen';
import { checkClock } from './src/services/clockGuard';
import { useStore } from './src/store/useApp';
import { updater, useUpdate } from './src/store/appUpdateStore';
import {
  MandatoryUpdateScreen,
  SettingsSheet,
  UpdateDialog,
} from './src/screens/appUpdate/UpdateScreens';
import { watchUser } from './src/sync/firebaseBackup';

const TABS = [
  { key: 'home', label: 'Home', icon: '⌂', Screen: HomeScreen },
  {
    key: 'received',
    label: 'Received',
    icon: '↓',
    Screen: MoneyReceivedScreen,
  },
  { key: 'cash', label: 'Cash Flow', icon: '⇄', Screen: CashFlowScreen },
  { key: 'loans', label: 'Loans', icon: '◎', Screen: LoansScreen },
  { key: 'daily', label: 'Daily Plan', icon: '☀', Screen: DailyPlanScreen },
  { key: 'backup', label: 'Backup', icon: '☁', Screen: BackupScreen },
] as const;
export type TabKey = (typeof TABS)[number]['key'];

function Shell() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<TabKey>('home');
  const { Screen } = TABS.find(t => t.key === tab)!;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tab === 'home') {
        return false;
      }
      setTab('home');
      return true;
    });
    return () => sub.remove();
  }, [tab]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView style={styles.body} behavior="padding">
        <Screen go={setTab} />
      </KeyboardAvoidingView>
      <View style={[styles.tabs, { paddingBottom: insets.bottom }]}>
        {TABS.map(t => (
          <Pressable
            key={t.key}
            style={styles.tab}
            onPress={() => setTab(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: t.key === tab }}
          >
            <Text style={[styles.icon, t.key === tab && styles.active]}>
              {t.icon}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.label, t.key === tab && styles.active]}
            >
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export default function App() {
  const [app, setApp] = useState<Awaited<ReturnType<typeof bootstrap>>>();
  const [failure, setFailure] = useState('');
  const { mandatory } = useUpdate();

  // Independent of the database, so a fixing update can still be installed if opening it fails.
  useEffect(() => {
    const check = () => {
      updater.onForeground().catch(() => undefined);
    };
    check();
    const state = AppState.addEventListener(
      'change',
      s => s === 'active' && check(),
    );
    return () => state.remove();
  }, []);

  useEffect(() => {
    bootstrap()
      .then(setApp)
      .catch(error => setFailure(String(error?.message ?? error)));
  }, []);

  useEffect(() => {
    if (!app) {
      return;
    }
    const foreground = async () => {
      useStore.getState().refresh(); // the local date may have changed
      const warning = await checkClock(app.db, new Date());
      if (warning) {
        Alert.alert('Check your date and time', warning);
      }
      await app.engine.onForeground();
    };
    const run = () => {
      foreground().catch(() => undefined);
    };
    run();
    const state = AppState.addEventListener(
      'change',
      s => s === 'active' && run(),
    );
    const net = NetInfo.addEventListener(s => {
      if (s.isConnected) {
        app.engine.onForeground().catch(() => undefined);
      }
    });
    const user = watchUser(() => useStore.getState().refresh());
    // Locks yesterday's estimates on screen at local midnight.
    let lastDay = new Date().getDate();
    const midnight = setInterval(() => {
      if (new Date().getDate() !== lastDay) {
        lastDay = new Date().getDate();
        run();
      }
    }, 15_000);
    return () => {
      state.remove();
      net();
      user();
      clearInterval(midnight);
    };
  }, [app]);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      {mandatory ? (
        <MandatoryUpdateScreen />
      ) : (
        <>
          {app ? (
            <AppContext.Provider value={app}>
              <Shell />
            </AppContext.Provider>
          ) : (
            <View style={styles.center}>
              {failure ? (
                <Text style={styles.failure}>
                  Tmoney could not open your data. Nothing was deleted.{'\n\n'}
                  {failure}
                </Text>
              ) : (
                <ActivityIndicator size="large" color={colors.primary} />
              )}
            </View>
          )}
          <SettingsSheet />
          <UpdateDialog />
        </>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1 },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 6 },
  icon: { fontSize: 20, color: colors.muted },
  label: { fontSize: 11, color: colors.muted },
  active: { color: colors.primary, fontWeight: '700' },
  center: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: colors.background,
  },
  failure: { color: colors.danger, textAlign: 'center' },
});
