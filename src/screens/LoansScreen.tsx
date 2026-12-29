import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useApp } from '../app/AppContext';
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
import { formatMoney } from '../domain/money';
import { Loan, LoanDirection } from '../domain/types';
import { useQuery } from '../store/useApp';

const DIRECTIONS = [
  { value: 'lent', label: 'Lent (I gave)' },
  { value: 'borrowed', label: 'Borrowed (I took)' },
] as const;
const ENTRY_LABEL = {
  initial: 'Started',
  add: 'Added more',
  repayment: 'Repayment',
} as const;

export function LoansScreen() {
  const { services } = useApp();
  const [direction, setDirection] = useState<LoanDirection>('lent');
  const [status, setStatus] = useState<'open' | 'settled'>('open');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const all =
    useQuery(
      () => services.loans.list(direction, search),
      [direction, search],
    ) ?? [];
  const loans = all.filter(l => l.status === status);
  const summary = useQuery(() => services.cash.summary(), []);

  return (
    <View style={styles.flex}>
      <RecordList
        data={loans}
        empty="No loans here."
        header={
          <View style={styles.header}>
            <Card
              title={
                direction === 'lent' ? 'Paona (owed to you)' : 'Dena (you owe)'
              }
            >
              <Text style={styles.big}>
                {formatMoney(
                  (direction === 'lent'
                    ? summary?.paonaMinor
                    : summary?.denaMinor) ?? 0,
                )}
              </Text>
            </Card>
            <Chips
              options={DIRECTIONS}
              value={direction}
              onChange={setDirection}
            />
            <Chips
              options={[
                { value: 'open', label: 'Open' },
                { value: 'settled', label: 'Settled' },
              ]}
              value={status}
              onChange={setStatus}
            />
            <Button label="New loan" onPress={() => setCreating(true)} />
            <Field
              label="Search name or note"
              value={search}
              onChangeText={setSearch}
            />
          </View>
        }
        render={l => (
          <Row
            title={
              l.personLabel
                ? `${l.personName} (${l.personLabel})`
                : l.personName
            }
            subtitle={`Since ${new Date(
              l.occurredAt,
            ).toDateString()} · #${l.id.slice(0, 6)}`}
            amount={
              l.status === 'settled' ? 'Settled' : formatMoney(l.amountMinor)
            }
            onPress={() => setSelected(l.id)}
          />
        )}
      />
      {creating ? (
        <NewLoan
          initialDirection={direction}
          onClose={() => setCreating(false)}
        />
      ) : null}
      {selected ? (
        <LoanDetail id={selected} onClose={() => setSelected(null)} />
      ) : null}
    </View>
  );
}

function NewLoan({
  initialDirection,
  onClose,
}: {
  initialDirection: LoanDirection;
  onClose: () => void;
}) {
  const { services } = useApp();
  const [direction, setDirection] = useState(initialDirection);
  const [personName, setName] = useState('');
  const [personLabel, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [when, setWhen] = useState(dateTimeValue());
  const { errors, busy, submit } = useSubmit();
  const same =
    useQuery(
      () => services.loans.candidates(personName, direction),
      [personName, direction],
    ) ?? [];
  const [target, setTarget] = useState<Loan | null>(null);

  return (
    <Sheet title="New loan" visible onClose={onClose}>
      {target ? (
        <>
          <Text style={styles.rowTitle}>
            Adding to {target.personName} #{target.id.slice(0, 6)} (
            {formatMoney(target.amountMinor)})
          </Text>
          <Button
            kind="secondary"
            label="Create a new separate loan instead"
            onPress={() => setTarget(null)}
          />
        </>
      ) : (
        <>
          <Chips
            options={DIRECTIONS}
            value={direction}
            onChange={setDirection}
          />
          <Field
            label="Person name"
            value={personName}
            onChangeText={setName}
            error={errors.personName}
          />
          {same.map(l => (
            <Button
              key={l.id}
              kind="secondary"
              onPress={() => setTarget(l)}
              label={`Add to existing #${l.id.slice(0, 6)}: ${formatMoney(
                l.amountMinor,
              )}`}
            />
          ))}
          <Field
            label="Label (optional, e.g. office)"
            value={personLabel}
            onChangeText={setLabel}
            error={errors.personLabel}
          />
        </>
      )}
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
      />
      <Button
        label="Save"
        disabled={busy}
        onPress={() =>
          submit(() => {
            const occurredAt = toIso(when);
            return target
              ? services.loans.addMore(
                  target.id,
                  toAmount(amount),
                  note,
                  occurredAt,
                )
              : services.loans.create({
                  direction,
                  personName,
                  personLabel,
                  amountMinor: toAmount(amount),
                  note,
                  occurredAt,
                });
          }, onClose)
        }
      />
    </Sheet>
  );
}

function LoanDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { services } = useApp();
  const data = useQuery(
    async () => ({
      loan: await services.loans.get(id),
      entries: await services.loans.entries(id),
    }),
    [id],
  );
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [when, setWhen] = useState(dateTimeValue());
  const [name, setName] = useState<string | null>(null);
  const { errors, busy, submit } = useSubmit();
  const loan = data?.loan;
  if (!loan) {
    return null;
  }
  const done = () => {
    setAmount('');
    setNote('');
    setWhen(dateTimeValue());
  };

  return (
    <Sheet title={loan.personName} visible onClose={onClose}>
      <Card
        title={`${
          loan.direction === 'lent' ? 'Lent' : 'Borrowed'
        } · #${loan.id.slice(0, 6)}`}
      >
        <Text style={styles.big}>
          {loan.status === 'settled'
            ? 'Settled'
            : formatMoney(loan.amountMinor)}
        </Text>
        {loan.note ? <Text style={styles.muted}>{loan.note}</Text> : null}
      </Card>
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
      />
      <Button
        label="Record repayment"
        disabled={busy || loan.status === 'settled'}
        onPress={() =>
          submit(
            () => services.loans.repay(id, toAmount(amount), note, toIso(when)),
            done,
          )
        }
      />
      <Button
        kind="secondary"
        label="Add more to this loan"
        disabled={busy}
        onPress={() =>
          submit(
            () =>
              services.loans.addMore(id, toAmount(amount), note, toIso(when)),
            done,
          )
        }
      />
      {loan.status === 'open' ? (
        <Button
          kind="secondary"
          label={`Settle in full (${formatMoney(loan.amountMinor)})`}
          onPress={() =>
            confirm(
              'Settle loan?',
              'The remaining amount is recorded as fully repaid.',
              () => services.loans.settle(id),
              'Settle',
            )
          }
        />
      ) : null}

      <Text style={styles.cardTitle}>History (tap an entry to delete it)</Text>
      {data.entries.map(e => (
        <Row
          key={e.id}
          title={ENTRY_LABEL[e.type]}
          subtitle={`${new Date(e.occurredAt).toDateString()}${
            e.note ? ` · ${e.note}` : ''
          }`}
          amount={formatMoney(e.amountMinor)}
          onPress={
            e.type === 'initial'
              ? undefined
              : () =>
                  confirm(
                    'Delete entry?',
                    'Its cash effect will be reversed: the loan balance and Net Balance will change.',
                    () => services.loans.removeEntry(id, e.id),
                  )
          }
        />
      ))}

      <Field
        label="Person name"
        value={name ?? loan.personName}
        onChangeText={setName}
        error={errors.personName}
      />
      <Button
        kind="secondary"
        label="Save name"
        disabled={busy || name === null}
        onPress={() =>
          submit(
            () => services.loans.updateDetails(id, { personName: name! }),
            () => setName(null),
          )
        }
      />
      <Button
        kind="danger"
        label="Delete whole loan"
        onPress={() =>
          confirm(
            'Delete loan?',
            'The loan and its whole history will be removed, and all of its cash effect on Net Balance reversed.',
            async () => {
              await services.loans.remove(id);
              onClose();
            },
          )
        }
      />
    </Sheet>
  );
}
