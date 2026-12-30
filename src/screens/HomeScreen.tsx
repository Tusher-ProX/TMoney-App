import React from 'react';
import { Text, View } from 'react-native';
import type { TabKey } from '../../App';
import { useApp } from '../app/AppContext';
import { Button, Card, Page, Row, styles } from '../components/ui';
import { useSettingsSheet } from '../store/appUpdateStore';
import { STATUS_LABEL } from './labels';
import { formatMoney } from '../domain/money';
import { useQuery } from '../store/useApp';

export function HomeScreen({ go }: { go: (tab: TabKey) => void }) {
  const { services } = useApp();
  const openSettings = useSettingsSheet(s => s.setOpen);
  const data = useQuery(async () => {
    const summary = await services.dashboard();
    return {
      summary,
      plan: await services.daily.analysis(services.daily.today()),
    };
  }, []);
  if (!data) {
    return null;
  }
  const { summary: s, plan } = data;
  return (
    <Page>
      <View style={styles.titleRow}>
        <Text style={styles.title}>Tmoney</Text>
        <Button
          kind="secondary"
          label="⚙ Settings"
          onPress={() => openSettings(true)}
        />
      </View>

      <Text style={styles.cardTitle}>FEATURE 1 · MONEY RECEIVED</Text>
      <Card title="Total Received" onPress={() => go('received')}>
        <Text style={styles.big}>{formatMoney(s.totalReceivedMinor)}</Text>
        <Text style={styles.muted}>
          A separate record. It is not part of Net Balance.
        </Text>
      </Card>

      <Text style={styles.cardTitle}>FEATURE 2 · CASH FLOW</Text>
      <Card title="Net Balance" onPress={() => go('cash')}>
        <Text style={[styles.big, s.netBalanceMinor < 0 && styles.dangerText]}>
          {formatMoney(s.netBalanceMinor)}
        </Text>
        <Text style={styles.muted}>
          This month: added {formatMoney(s.monthAddMoneyMinor)} · spent{' '}
          {formatMoney(s.monthExpenseMinor)}
        </Text>
      </Card>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Card title="Paona (owed to you)" onPress={() => go('loans')}>
            <Text style={styles.rowTitle}>{formatMoney(s.paonaMinor)}</Text>
          </Card>
        </View>
        <View style={styles.flex}>
          <Card title="Dena (you owe)" onPress={() => go('loans')}>
            <Text style={styles.rowTitle}>{formatMoney(s.denaMinor)}</Text>
          </Card>
        </View>
      </View>
      <Card title="Today's spending" onPress={() => go('daily')}>
        <Text style={styles.rowTitle}>{formatMoney(plan.day.actualMinor)}</Text>
        <Text style={styles.muted}>
          {plan.day.estimatedMinor === null
            ? STATUS_LABEL.no_estimate
            : `${STATUS_LABEL[plan.day.status]} · estimate ${formatMoney(
                plan.day.estimatedMinor,
              )}`}
        </Text>
      </Card>

      <Text style={styles.cardTitle}>Recent cash flow (Feature 2)</Text>
      {s.recentCashTransactions.length === 0 ? (
        <Text style={styles.muted}>Nothing yet.</Text>
      ) : null}
      {s.recentCashTransactions.map(t => (
        <Row
          key={t.id}
          title={t.categoryLabel}
          subtitle={new Date(t.occurredAt).toDateString()}
          tone={t.type === 'expense' ? 'danger' : 'success'}
          amount={`${t.type === 'expense' ? '−' : '+'} ${formatMoney(
            t.amountMinor,
          )}`}
        />
      ))}
      <Text style={styles.cardTitle}>Recently received (Feature 1)</Text>
      {s.recentReceived.length === 0 ? (
        <Text style={styles.muted}>Nothing yet.</Text>
      ) : null}
      {s.recentReceived.map(r => (
        <Row
          key={r.id}
          title={r.sourceLabel}
          subtitle={new Date(r.occurredAt).toDateString()}
          amount={formatMoney(r.amountMinor)}
        />
      ))}
    </Page>
  );
}
