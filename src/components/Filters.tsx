import React, { useState } from 'react';
import { View } from 'react-native';
import { parseLocalDateTime } from '../domain/date';
import { parseAmountToMinor } from '../domain/money';
import { FilterCriteria } from '../domain/types';
import { Button, Dropdown, Field, styles } from './ui';

export interface FilterState {
  text: string;
  fromDate: string;
  toDate: string;
  label: string;
  min: string;
  max: string;
}
export const EMPTY_FILTER: FilterState = {
  text: '',
  fromDate: '',
  toDate: '',
  label: '',
  min: '',
  max: '',
};

/** Incomplete or invalid inputs are simply not applied. */
export function toCriteria(f: FilterState): FilterCriteria {
  const day = (v: string) => (parseLocalDateTime(v) ? v.trim() : undefined);
  return {
    text: f.text,
    label: f.label || undefined,
    fromDate: day(f.fromDate),
    toDate: day(f.toDate),
    minAmountMinor: parseAmountToMinor(f.min) ?? undefined,
    maxAmountMinor: parseAmountToMinor(f.max) ?? undefined,
  };
}

export function Filters({
  value,
  onChange,
  labelTitle,
  labels,
}: {
  value: FilterState;
  onChange: (v: FilterState) => void;
  labelTitle: string;
  labels: { id: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<FilterState>) => onChange({ ...value, ...patch });
  return (
    <View>
      <Field
        label="Search"
        value={value.text}
        onChangeText={text => set({ text })}
      />
      <Button
        kind="secondary"
        label={open ? 'Hide filters' : 'More filters'}
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <View>
          <Dropdown
            label={labelTitle}
            value={value.label}
            options={labels}
            onSelect={label => set({ label })}
          />
          <View style={styles.row}>
            <View style={styles.flex}>
              <Field
                label="From (YYYY-MM-DD)"
                value={value.fromDate}
                onChangeText={fromDate => set({ fromDate })}
              />
            </View>
            <View style={styles.flex}>
              <Field
                label="To (YYYY-MM-DD)"
                value={value.toDate}
                onChangeText={toDate => set({ toDate })}
              />
            </View>
          </View>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Field
                label="Min amount"
                keyboardType="decimal-pad"
                value={value.min}
                onChangeText={min => set({ min })}
              />
            </View>
            <View style={styles.flex}>
              <Field
                label="Max amount"
                keyboardType="decimal-pad"
                value={value.max}
                onChangeText={max => set({ max })}
              />
            </View>
          </View>
          <Button
            kind="secondary"
            label="Clear filters"
            onPress={() => onChange(EMPTY_FILTER)}
          />
        </View>
      ) : null}
    </View>
  );
}
