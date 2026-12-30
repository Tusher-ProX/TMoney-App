import React, { ReactNode, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toLocalDate, toLocalTime, parseLocalDateTime } from '../domain/date';
import { ValidationError } from '../domain/errors';
import { parseAmountToMinor } from '../domain/money';
import { useStore } from '../store/useApp';
import { colors } from './theme';

export function Card({
  title,
  children,
  onPress,
}: {
  title?: string;
  children: ReactNode;
  onPress?: () => void;
}) {
  return (
    <Pressable style={styles.card} onPress={onPress} disabled={!onPress}>
      {title ? <Text style={styles.cardTitle}>{title}</Text> : null}
      {children}
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, styles[kind], disabled && styles.disabled]}
    >
      <Text
        style={[
          styles.buttonText,
          kind !== 'primary' && styles.buttonTextAlt,
          kind === 'danger' && styles.dangerText,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Chips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.row}>
      {options.map(o => (
        <Pressable
          key={o.value}
          style={[styles.chip, o.value === value && styles.chipOn]}
          onPress={() => onChange(o.value)}
        >
          <Text style={o.value === value ? styles.chipTextOn : styles.text}>
            {o.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Field({
  label,
  error,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, !!error && styles.inputError]}
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        {...props}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export const AmountField = (props: {
  value: string;
  onChangeText: (v: string) => void;
  error?: string;
  label?: string;
}) => (
  <Field
    label="Amount (৳)"
    keyboardType="decimal-pad"
    placeholder="0.00"
    {...props}
  />
);

export function DateTimeFields({
  value,
  onChange,
  error,
}: {
  value: { date: string; time: string };
  onChange: (v: { date: string; time: string }) => void;
  error?: string;
}) {
  const parsed = parseLocalDateTime(value.date, value.time);
  return (
    <View>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Field
            label="Date (YYYY-MM-DD)"
            value={value.date}
            onChangeText={date => onChange({ ...value, date })}
            error={error}
          />
        </View>
        <View style={styles.flex}>
          <Field
            label="Time (24h HH:mm)"
            value={value.time}
            onChangeText={time => onChange({ ...value, time })}
          />
        </View>
      </View>
      {parsed && parsed.getTime() > Date.now() + 60_000 ? (
        <Text style={styles.warning}>This date is in the future.</Text>
      ) : null}
    </View>
  );
}

export const dateTimeValue = (iso?: string) => {
  const date = iso ? new Date(iso) : new Date();
  return { date: toLocalDate(date), time: toLocalTime(date) };
};

/** Keeps the original timestamp if the shown date/time was not edited. */
export function toIso(
  value: { date: string; time: string },
  original?: string,
): string {
  if (original) {
    const shown = dateTimeValue(original);
    if (shown.date === value.date && shown.time === value.time) {
      return original;
    }
  }
  return parseLocalDateTime(value.date, value.time)?.toISOString() ?? 'invalid';
}

/** NaN makes the service report a field error. */
export const toAmount = (text: string) => parseAmountToMinor(text) ?? NaN;

/** Runs a form action: field errors are shown inline, other errors in an alert. */
export function useSubmit() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const submit = async (action: () => Promise<unknown>, done?: () => void) => {
    if (busy) {
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      await action();
      done?.();
    } catch (error) {
      if (error instanceof ValidationError) {
        setErrors(error.fields);
      } else {
        Alert.alert('Could not complete', (error as Error).message);
        useStore.getState().refresh();
      }
    } finally {
      setBusy(false);
    }
  };
  return { errors, busy, submit, reset: () => setErrors({}) };
}

export function confirm(
  title: string,
  message: string,
  action: () => Promise<unknown>,
  label = 'Delete',
) {
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: label,
      style: 'destructive',
      onPress: () => {
        action().catch(error =>
          Alert.alert('Could not complete', error.message),
        );
      },
    },
  ]);
}

export function Sheet({
  title,
  visible,
  onClose,
  children,
}: {
  title: string;
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[
          styles.sheet,
          { paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
        behavior="padding"
      >
        <View style={styles.sheetHeader}>
          <Text style={styles.title}>{title}</Text>
          <Button kind="secondary" label="Close" onPress={onClose} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.sheetBody}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Searchable dropdown with "Add custom" and archive. */
export function Dropdown({
  label,
  value,
  options,
  onSelect,
  onAdd,
  onArchive,
  error,
}: {
  label: string;
  value: string;
  options: { id: string; label: string }[];
  onSelect: (label: string, id?: string) => void;
  onAdd?: (label: string) => Promise<{ id: string; label: string }>;
  onArchive?: (id: string) => Promise<void>;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const query = search.trim().replace(/\s+/g, ' ');
  const shown = options.filter(o =>
    o.label.toLowerCase().includes(query.toLowerCase()),
  );
  const exact = options.some(
    o => o.label.toLowerCase() === query.toLowerCase(),
  );
  const choose = (name: string, id?: string) => {
    onSelect(name, id);
    setOpen(false);
    setSearch('');
  };
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        style={[styles.input, styles.select, !!error && styles.inputError]}
        onPress={() => setOpen(true)}
      >
        <Text style={value ? styles.text : styles.muted}>
          {value || 'Select…'}
        </Text>
        <Text style={styles.muted}>▾</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Sheet title={label} visible={open} onClose={() => setOpen(false)}>
        <Field
          label={onAdd ? 'Search or type a new one' : 'Search'}
          value={search}
          onChangeText={setSearch}
        />
        {onAdd && query && !exact ? (
          <Button
            label={`Add “${query}”`}
            onPress={() => {
              onAdd(query)
                .then(o => choose(o.label, o.id))
                .catch(e => Alert.alert('Could not add', e.message));
            }}
          />
        ) : null}
        {shown.map(o => (
          <View key={o.id} style={styles.optionRow}>
            <Pressable
              style={styles.flex}
              onPress={() => choose(o.label, o.id)}
            >
              <Text style={styles.option}>{o.label}</Text>
            </Pressable>
            {onArchive ? (
              <Pressable
                onPress={() =>
                  confirm(
                    'Hide option?',
                    `“${o.label}” will not be suggested again. Old records keep it.`,
                    () => onArchive(o.id),
                    'Hide',
                  )
                }
              >
                <Text style={styles.muted}>Hide</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
      </Sheet>
    </View>
  );
}

/** Virtualised list that asks for the next page near the end. */
export function RecordList<T extends { id: string }>({
  data,
  header,
  render,
  onMore,
  empty,
}: {
  data: T[];
  header?: React.ReactElement;
  render: (item: T) => React.ReactElement;
  onMore?: () => void;
  empty: string;
}) {
  return (
    <FlatList
      data={data}
      keyExtractor={item => item.id}
      renderItem={({ item }) => render(item)}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <Text style={[styles.muted, styles.empty]}>{empty}</Text>
      }
      onEndReached={onMore}
      onEndReachedThreshold={0.4}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.page}
    />
  );
}

export function Row({
  title,
  subtitle,
  amount,
  tone,
  onPress,
}: {
  title: string;
  subtitle?: string;
  amount: string;
  tone?: 'success' | 'danger';
  onPress?: () => void;
}) {
  return (
    <Pressable style={styles.listRow} onPress={onPress} disabled={!onPress}>
      <View style={styles.flex}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.muted}>{subtitle}</Text> : null}
      </View>
      <Text
        style={[
          styles.rowTitle,
          tone === 'success' && styles.successText,
          tone === 'danger' && styles.dangerText,
        ]}
      >
        {amount}
      </Text>
    </Pressable>
  );
}

export const Page = ({ children }: { children: ReactNode }) => (
  <ScrollView
    contentContainerStyle={styles.page}
    keyboardShouldPersistTaps="handled"
  >
    {children}
  </ScrollView>
);

export const styles = StyleSheet.create({
  page: { padding: 16, gap: 10, paddingBottom: 32 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  title: { color: colors.text, fontSize: 20, fontWeight: '700' },
  big: { color: colors.text, fontSize: 28, fontWeight: '800' },
  text: { color: colors.text },
  muted: { color: colors.muted, fontSize: 12 },
  error: { color: colors.danger, fontSize: 12, marginTop: 2 },
  warning: { color: colors.warning, fontSize: 12 },
  successText: { color: colors.success },
  dangerText: { color: colors.danger },
  row: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    alignItems: 'flex-start',
  },
  flex: { flex: 1 },
  button: {
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.primarySoft },
  danger: { borderWidth: 1, borderColor: colors.danger },
  disabled: { opacity: 0.5 },
  buttonText: { color: '#fff', fontWeight: '700' },
  buttonTextAlt: { color: colors.primary },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: 20,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipTextOn: { color: '#fff', fontWeight: '700' },
  field: { marginBottom: 8 },
  label: { color: colors.muted, fontSize: 12, marginBottom: 3 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
  },
  inputError: { borderColor: colors.danger },
  select: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  sheet: { flex: 1, backgroundColor: colors.background },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  sheetBody: { padding: 16, paddingTop: 0, gap: 8, paddingBottom: 40 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  option: { color: colors.text, fontSize: 16, paddingVertical: 12 },
  listRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowTitle: { color: colors.text, fontWeight: '600', fontSize: 15 },
  empty: { textAlign: 'center', padding: 24 },
  header: { gap: 10 },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  centerText: { textAlign: 'center' },
  bar: { height: 5, backgroundColor: colors.primary, borderRadius: 3 },
  stack: { gap: 8 },
});
