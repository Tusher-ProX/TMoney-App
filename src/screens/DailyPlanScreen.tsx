import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useApp } from '../app/AppContext';
import {
  AmountField,
  Button,
  Card,
  Chips,
  Page,
  Row,
  styles,
  toAmount,
  useSubmit,
} from '../components/ui';
import { addDays } from '../domain/date';
import { Comparison } from '../domain/dailyPlan';
import { formatMoney, minorToInput } from '../domain/money';
import { DailyTimeSlot } from '../domain/types';
import { useQuery } from '../store/useApp';
import { SLOT_LABEL, STATUS_LABEL } from './labels';

const describe = (c: Comparison) =>
  c.estimatedMinor === null
    ? STATUS_LABEL.no_estimate
    : `${STATUS_LABEL[c.status]}${
        c.varianceMinor ? ` by ${formatMoney(Math.abs(c.varianceMinor))}` : ''
      } · estimate ${formatMoney(c.estimatedMinor)}`;

export function DailyPlanScreen() {
  const { services } = useApp();
  const today = services.daily.today();
  const [picked, setPicked] = useState<string | null>(null);
  const [range, setRange] = useState<'7' | '30'>('7');
  const date = picked ?? today;
  const data = useQuery(
    async () => ({
      plan: await services.daily.analysis(date, Number(range)),
      editable: await services.daily.isEditable(date),
    }),
    [date, range, today],
  );
  if (!data || data.plan.localDate !== date) {
    return null;
  }
  const { plan, editable } = data;
  const max = Math.max(1, ...plan.days.map(d => d.actualMinor));

  return (
    <Page>
      <View style={styles.row}>
        <Button
          kind="secondary"
          label="‹ Previous"
          onPress={() => setPicked(addDays(date, -1))}
        />
        <View style={styles.flex}>
          <Text style={[styles.title, styles.centerText]}>
            {date === today ? 'Today' : date}
          </Text>
        </View>
        <Button
          kind="secondary"
          label="Next ›"
          disabled={date >= today}
          onPress={() => setPicked(addDays(date, 1))}
        />
      </View>
      {!editable ? (
        <Text style={styles.warning}>
          Read-only: estimates can be changed only on their own day.
        </Text>
      ) : null}

      <Card title="Whole day">
        <Text style={styles.big}>{formatMoney(plan.day.actualMinor)}</Text>
        <Text
          style={[styles.text, plan.day.status === 'over' && styles.dangerText]}
        >
          {describe(plan.day)}
        </Text>
        <Text style={styles.muted}>
          {plan.trend.direction === 'same'
            ? 'Same as the previous day'
            : `${
                plan.trend.direction === 'up' ? '▲ Up' : '▼ Down'
              } ${formatMoney(
                plan.trend.differenceMinor,
              )} from the previous day`}
        </Text>
      </Card>

      {plan.slots.map(s => (
        <Slot
          key={`${date}-${s.slot}-${s.estimatedMinor}`}
          date={date}
          slot={s.slot}
          comparison={s}
          editable={editable}
        />
      ))}
      <Text style={styles.muted}>
        Estimates are plans only. They never change Net Balance.
      </Text>

      <Chips
        options={[
          { value: '7', label: '7 days' },
          { value: '30', label: '30 days' },
        ]}
        value={range}
        onChange={setRange}
      />
      <Card title={`Spending ${plan.rangeStart} to ${plan.rangeEnd}`}>
        <Text style={styles.rowTitle}>
          Average per day: {formatMoney(plan.averageMinor)}
        </Text>
        {[...plan.days].reverse().map(d => (
          <View key={d.date}>
            <Row
              title={d.date}
              amount={formatMoney(d.actualMinor)}
              subtitle={
                d.estimateMinor === null
                  ? STATUS_LABEL.no_estimate
                  : `Estimate ${formatMoney(d.estimateMinor)}`
              }
              tone={
                d.estimateMinor !== null && d.actualMinor > d.estimateMinor
                  ? 'danger'
                  : undefined
              }
            />
            <View
              style={[styles.bar, { width: `${(d.actualMinor / max) * 100}%` }]}
            />
          </View>
        ))}
      </Card>
    </Page>
  );
}

function Slot({
  date,
  slot,
  comparison,
  editable,
}: {
  date: string;
  slot: DailyTimeSlot;
  comparison: Comparison;
  editable: boolean;
}) {
  const { services } = useApp();
  const [text, setText] = useState(
    comparison.estimatedMinor === null
      ? ''
      : minorToInput(comparison.estimatedMinor),
  );
  const { errors, busy, submit } = useSubmit();
  return (
    <Card title={SLOT_LABEL[slot]}>
      <Text style={styles.rowTitle}>
        Spent {formatMoney(comparison.actualMinor)}
      </Text>
      <Text
        style={[
          styles.muted,
          comparison.status === 'over' && styles.dangerText,
        ]}
      >
        {describe(comparison)}
      </Text>
      {editable ? (
        <View>
          <AmountField
            label="Estimate (৳)"
            value={text}
            onChangeText={setText}
            error={errors.amount}
          />
          <Button
            kind="secondary"
            disabled={busy || !text.trim()}
            label={
              comparison.estimatedMinor === null
                ? 'Set estimate'
                : 'Update estimate'
            }
            onPress={() =>
              submit(() =>
                services.daily.upsert({
                  localDate: date,
                  timeSlot: slot,
                  estimatedAmountMinor: toAmount(text),
                }),
              )
            }
          />
        </View>
      ) : null}
    </Card>
  );
}
