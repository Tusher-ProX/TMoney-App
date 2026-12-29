import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useApp } from '../app/AppContext';
import { EMPTY_FILTER, Filters, toCriteria } from '../components/Filters';
import { OptionDropdown } from '../components/OptionDropdown';
import {
  AmountField,
  Button,
  Card,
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
import { formatMoney, minorToInput } from '../domain/money';
import { MoneyReceivedRecord } from '../domain/types';
import { useQuery } from '../store/useApp';

export function MoneyReceivedScreen() {
  const { services } = useApp();
  const [filter, setFilter] = useState(EMPTY_FILTER);
  const [limit, setLimit] = useState(20);
  const [editing, setEditing] = useState<MoneyReceivedRecord | 'new' | null>(
    null,
  );
  const records =
    useQuery(
      () => services.received.list(toCriteria(filter), { limit, offset: 0 }),
      [filter, limit],
    ) ?? [];
  const total = useQuery(() => services.received.total(), []) ?? 0;
  const labels =
    useQuery(() => services.options.list('received_source', true), []) ?? [];

  return (
    <View style={styles.flex}>
      <RecordList
        data={records}
        empty="No received money found."
        onMore={() => records.length === limit && setLimit(limit + 20)}
        header={
          <View style={styles.header}>
            <Card title="Total Received (Feature 1 only)">
              <Text style={styles.big}>{formatMoney(total)}</Text>
              <Text style={styles.muted}>Does not change Net Balance.</Text>
            </Card>
            <Button
              label="Add received money"
              onPress={() => setEditing('new')}
            />
            <Filters
              value={filter}
              onChange={setFilter}
              labelTitle="Source"
              labels={labels}
            />
          </View>
        }
        render={r => (
          <Row
            title={r.sourceLabel}
            subtitle={`${new Date(r.occurredAt).toDateString()}${
              r.note ? ` · ${r.note}` : ''
            }`}
            amount={formatMoney(r.amountMinor)}
            onPress={() => setEditing(r)}
          />
        )}
      />
      {editing ? (
        <ReceivedForm
          record={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </View>
  );
}

function ReceivedForm({
  record,
  onClose,
}: {
  record?: MoneyReceivedRecord;
  onClose: () => void;
}) {
  const { services } = useApp();
  const [source, setSource] = useState({
    label: record?.sourceLabel ?? '',
    id: record?.sourceOptionId,
  });
  const [amount, setAmount] = useState(
    record ? minorToInput(record.amountMinor) : '',
  );
  const [when, setWhen] = useState(dateTimeValue(record?.occurredAt));
  const [note, setNote] = useState(record?.note ?? '');
  const { errors, busy, submit } = useSubmit();

  const save = () =>
    submit(() => {
      const input = {
        sourceLabel: source.label,
        sourceOptionId: source.id,
        amountMinor: toAmount(amount),
        occurredAt: toIso(when, record?.occurredAt),
        note,
      };
      return record
        ? services.received.update(record.id, input)
        : services.received.create(input);
    }, onClose);

  return (
    <Sheet
      title={record ? 'Edit received money' : 'Money received'}
      visible
      onClose={onClose}
    >
      <Text style={styles.muted}>
        This only records where money came from. To add it to your cash balance,
        use Cash Flow → Add Money separately.
      </Text>
      <OptionDropdown
        group="received_source"
        label="Source"
        value={source.label}
        error={errors.source}
        onSelect={(label, id) => setSource({ label, id })}
      />
      <AmountField
        value={amount}
        onChangeText={setAmount}
        error={errors.amount}
      />
      <DateTimeFields value={when} onChange={setWhen} error={errors.date} />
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
              'Delete record?',
              'Total Received will be recalculated.',
              async () => {
                await services.received.remove(record.id);
                onClose();
              },
            )
          }
        />
      ) : null}
    </Sheet>
  );
}
