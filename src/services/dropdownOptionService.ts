import { findById, insert, OPTIONS, selectAll } from '../data/mappers';
import {
  cleanLabel,
  DEFAULT_OPTIONS,
  normalizeLabel,
} from '../domain/dropdown';
import { NotFoundError } from '../domain/errors';
import { DropdownOption, DropdownOptionGroup } from '../domain/types';
import { Validator } from '../domain/validation';
import { Context } from './context';

const featureOf = (group: DropdownOptionGroup) =>
  group === 'received_source' ? 'feature1' : 'feature2';

export function dropdownOptionService(ctx: Context) {
  return {
    /** Inserts missing default suggestions. Safe to run on every start. */
    async seedDefaults(): Promise<void> {
      await ctx.db.transaction(async tx => {
        const now = ctx.clock().toISOString();
        for (const [group, labels] of Object.entries(DEFAULT_OPTIONS)) {
          for (const label of labels) {
            await tx.run(
              `INSERT OR IGNORE INTO dropdown_options
               (id, group_key, label, normalized_label, is_default, is_archived, created_at, updated_at)
               VALUES (?, ?, ?, ?, 1, 0, ?, ?)`,
              [ctx.newId(), group, label, normalizeLabel(label), now, now],
            );
          }
        }
      });
    },
    list(
      group: DropdownOptionGroup,
      includeArchived = false,
    ): Promise<DropdownOption[]> {
      const usage =
        group === 'received_source'
          ? 'SELECT COUNT(*) FROM received_money_records r WHERE r.source_label = o.label'
          : `SELECT COUNT(*) FROM cash_transactions c WHERE c.category_label = o.label AND c.type = '${
              group === 'expense_category' ? 'expense' : 'add_money'
            }'`;
      return selectAll(
        ctx.db,
        { ...OPTIONS, name: 'dropdown_options o' },
        `WHERE group_key = ? ${
          includeArchived ? '' : 'AND is_archived = 0'
        } ORDER BY (${usage}) DESC, rowid`,
        [group],
      );
    },
    /** Returns the existing option for a matching label; un-archives it if the user adds it again. */
    async create(
      group: DropdownOptionGroup,
      label: string,
    ): Promise<DropdownOption> {
      const v = new Validator();
      const text = v.required('label', label, 50, 'Label');
      v.check();
      const option = await ctx.db.transaction(async tx => {
        const normalized = normalizeLabel(cleanLabel(text));
        const [existing] = await selectAll(
          tx,
          OPTIONS,
          'WHERE group_key = ? AND normalized_label = ?',
          [group, normalized],
        );
        const now = ctx.clock().toISOString();
        if (existing) {
          if (existing.isArchived) {
            await tx.run(
              'UPDATE dropdown_options SET is_archived = 0, updated_at = ? WHERE id = ?',
              [now, existing.id],
            );
          }
          return { ...existing, isArchived: false };
        }
        const created: DropdownOption = {
          id: ctx.newId(),
          group,
          label: text,
          normalizedLabel: normalized,
          isDefault: false,
          isArchived: false,
          createdAt: now,
          updatedAt: now,
        };
        await insert(tx, OPTIONS, created);
        return created;
      });
      ctx.changed(featureOf(group));
      return option;
    },
    async archive(id: string): Promise<void> {
      const group = await ctx.db.transaction(async tx => {
        const option = await findById(tx, OPTIONS, id);
        if (!option) {
          throw new NotFoundError('Option', id);
        }
        await tx.run(
          'UPDATE dropdown_options SET is_archived = 1, updated_at = ? WHERE id = ?',
          [ctx.clock().toISOString(), id],
        );
        return option.group;
      });
      ctx.changed(featureOf(group));
    },
  };
}
