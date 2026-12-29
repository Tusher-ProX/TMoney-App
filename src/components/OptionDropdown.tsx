import React from 'react';
import { useApp } from '../app/AppContext';
import { DropdownOptionGroup } from '../domain/types';
import { useQuery } from '../store/useApp';
import { Dropdown } from './ui';

export function OptionDropdown({
  group,
  label,
  value,
  onSelect,
  error,
}: {
  group: DropdownOptionGroup;
  label: string;
  value: string;
  onSelect: (label: string, id?: string) => void;
  error?: string;
}) {
  const { services } = useApp();
  const options = useQuery(() => services.options.list(group), [group]) ?? [];
  return (
    <Dropdown
      label={label}
      value={value}
      options={options}
      error={error}
      onSelect={onSelect}
      onAdd={name => services.options.create(group, name)}
      onArchive={id => services.options.archive(id)}
    />
  );
}
