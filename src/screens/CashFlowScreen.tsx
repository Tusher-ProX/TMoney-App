import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useApp } from '../app/AppContext';
import { EMPTY_FILTER, Filters, toCriteria } from '../components/Filters';
import { OptionDropdown } from '../components/OptionDropdown';
import {
  AmountField,
  Button,
  Card,
  Chips,
  confirm,
  DateTimeFields,
  dateTimeValue,
  Field,
  RecordList,
  Row,
  Sheet,
  styles,
  toAmount,
  toIso,
  useSubmit,
} from '../components/ui';
import { parseLocalDateTime, suggestSlot } from '../domain/date';
import { formatMoney, minorToInput } from '../domain/money';
import {
  CashTransaction,
  CashTransactionType,
  DailyTimeSlot,
} from '../domain/types';
import { useQuery } from '../store/useApp';
import { SLOT_LABEL, SLOT_OPTIONS } from './labels';

const TYPE_FILTER = [
  { value: 'all', label: 'All' },
  { value: 'add_money', label: 'Add Money' },
  { value: 'expense', label: 'Expense' },
] as const;

export function CashFlowScreen() {
  const { services } = useApp();
  const [filter, setFilter] = useState(EMPTY_FILTER);
  const [type, setType] = useState<'all' | CashTransactionType>('all');
  const [limit, setLimit] = useState(20);
  const [editing, setEditing] = useState<CashTransaction | 'new' | null>(null);
  const records =
    useQuery(
      () =>
        services.cash.list(
          { ...toCriteria(filter), type: type === 'all' ? undefined : type },
          { limit, offset: 0 },
        ),
      [filter, type, limit],
    ) ?? [];
  const summary = useQuery(() => services.cash.summary(), []);
  const labels =
    useQuery(async () => {
      const all = [
        ...(await services.options.list('expense_category', true)),
        ...(await services.options.list('cash_category', true)),
      ];
      return all.filter(
        (o, i) => all.findIndex(x => x.label === o.label) === i,
      );
    }, []) ?? [];

  return (
    <View style={styles.flex}>
      <RecordList
        data={records}
        empty="No transactions found."
        onMore={() => records.length === limit && setLimit(limit + 20)}
        header={
          <View style={styles.header}>
            <Card title="Net Balance (Feature 2)">
              <Text style={styles.big}>
                {formatMoney(summary?.netBalanceMinor ?? 0)}
              </Text>
              <Text style={styles.muted}>
                Loans are included; see the Loans tab.
              </Text>
            </Card>
            <Button
              label="Add money / expense"
              onPress={() => setEditing('new')}
            />
            <Chips options={TYPE_FILTER} value={type} onChange={setType} />
            <Filters
              value={filter}
              onChange={setFilter}
              labelTitle="Category"
              labels={labels}
            />
          </View>
        }
        render={t => (
          <Row
            title={t.categoryLabel}
            subtitle={[
              new Date(t.occurredAt).toDateString(),
              t.timeSlot && SLOT_LABEL[t.timeSlot],
              t.counterparty,
              t.reason,
              t.note,
            ]
              .filter(Boolean)
              .join(' · ')}
            tone={t.type === 'expense' ? 'danger' : 'success'}
            amount={`${t.type === 'expense' ? '−' : '+'} ${formatMoney(
              t.amountMinor,
            )}`}
            onPress={() => setEditing(t)}
          />
        )}
      />
      {editing ? (
        <CashForm
          record={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </View>
  );
}

function CashForm({
  record,
  onClose,
}: {
  record?: CashTransaction;
  onClose: () => void;
}) {
  const { services } = useApp();
  const [type, setType] = useState<CashTransactionType>(
    record?.type ?? 'expense',
  );
  const [category, setCategory] = useState({
    label: record?.categoryLabel ?? '',
    id: record?.categoryOptionId,
  });
  const [amount, setAmount] = useState(
    record ? minorToInput(record.amountMinor) : '',
  );
  const [when, setWhen] = useState(dateTimeValue(record?.occurredAt));
  const [slot, setSlot] = useState<DailyTimeSlot | undefined>(record?.timeSlot);
  const [counterparty, setCounterparty] = useState(record?.counterparty ?? '');
  const [reason, setReason] = useState(record?.reason ?? '');
  const [note, setNote] = useState(record?.note ?? '');
  const { errors, busy, submit } = useSubmit();
  // Suggest a slot from the entered time until the user picks one.
  const shownSlot =
    slot ?? suggestSlot(parseLocalDateTime(when.date, when.time) ?? new Date());

  const save = () =>
    submit(() => {
      const input = {
        type,
        amountMinor: toAmount(amount),
        categoryLabel: category.label,
        categoryOptionId: category.id,
        timeSlot: type === 'expense' ? shownSlot : undefined,
        counterparty,
        reason,
        note,
        occurredAt: toIso(when, record?.occurredAt),
      };
      return record
        ? services.cash.update(record.id, input)
        : services.cash.create(input);
    }, onClose);

  return (
    <Sheet
      title={record ? 'Edit transaction' : 'New transaction'}
      visible
      onClose={onClose}
    >
      <Chips
        options={[
          { value: 'expense', label: 'Expense' },
          { value: 'add_money', label: 'Add Money' },
        ]}
        value={type}
        onChange={next => {
          setType(next);
          setCategory({ label: '', id: undefined });
        }}
      />
      {type === 'add_money' ? (
        <Text style={styles.muted}>
          This increases Net Balance. A “Money Received” entry is a separate
          record and is never copied here.
        </Text>
      ) : null}
      <AmountField
        value={amount}
        onChangeText={setAmount}
        error={errors.amount}
      />
      <OptionDropdown
        key={type}
        group={type === 'expense' ? 'expense_category' : 'cash_category'}
        label="Category"
        value={category.label}
        error={errors.category}
        onSelect={(label, id) => setCategory({ label, id })}
      />
      <DateTimeFields value={when} onChange={setWhen} error={errors.date} />
      {type === 'expense' ? (
        <View>
          <Text style={styles.label}>Time slot</Text>
          <Chips options={SLOT_OPTIONS} value={shownSlot} onChange={setSlot} />
        </View>
      ) : null}
      <Field
        label="Person / shop (optional)"
        value={counterparty}
        onChangeText={setCounterparty}
        error={errors.counterparty}
      />
      <Field
        label="Reason (optional)"
        value={reason}
        onChangeText={setReason}
        error={errors.reason}
      />
      <Field
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        error={errors.note}
        multiline
      />
      <Button label="Save" onPress={save} disabled={busy} />
      {record ? (
        <Button
          kind="danger"
          label="Delete"
          onPress={() =>
            confirm(
              'Delete transaction?',
              'Its effect on Net Balance will be reversed.',
              async () => {
                await services.cash.remove(record.id);
                onClose();
              },
            )
          }
        />
      ) : null}
    </Sheet>
  );
}
