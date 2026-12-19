import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import type { InventoryEntry } from '@/db/repositories/inventory';
import { consumeBatch, freezeBatch } from '@/db/repositories/stock';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { addDays } from '@/lib/dates';
import { expiryStatus, type ExpiryStatus } from '@/lib/expiry';
import { Spacing } from '@/theme';

type Run = (action: () => { historyIds: string[] }, message: string) => void;

function formatQuantity(value: number) {
  return String(Math.round(value * 100) / 100).replace('.', ',');
}

export function expiryText(status: ExpiryStatus) {
  switch (status.kind) {
    case 'none':
      return t.inventory.expiry.none;
    case 'today':
      return t.inventory.expiry.today;
    case 'expired':
      return t.inventory.expiry.expired(status.days);
    default:
      return t.inventory.expiry.inDays(status.days);
  }
}

/** Text + icon for the status, so it never relies on colour alone. */
function badge(status: ExpiryStatus): { icon: string; label: string } | null {
  switch (status.kind) {
    case 'expired':
      return { icon: '⛔', label: t.expiring.statusExpired };
    case 'today':
    case 'soon':
      return { icon: '⚠', label: t.expiring.statusSoon };
    case 'ok':
      return { icon: '✓', label: t.expiring.statusOk };
    default:
      return null;
  }
}

type Props = { entry: InventoryEntry; today: string; run: Run };

export function InventoryRow({ entry, today, run }: Props) {
  const theme = useTheme();
  const { batch, product } = entry;
  const status = expiryStatus(batch.expiresAt, today);
  const tag = badge(status);
  const urgent = status.kind === 'expired' || status.kind === 'today' || status.kind === 'soon';
  const name = product.name;

  return (
    <ThemedView
      type="backgroundElement"
      style={[
        styles.row,
        { borderLeftColor: urgent ? theme.primary : theme.border, borderLeftWidth: urgent ? 6 : 1 },
      ]}>
      <View style={styles.header}>
        <ThemedText type="subtitle" style={styles.name}>
          {name}
        </ThemedText>
        <ThemedText type="smallBold">
          {formatQuantity(batch.quantity)} {t.units[batch.unit]}
        </ThemedText>
      </View>
      <ThemedText themeColor="textSecondary" type="small">
        {t.zones[batch.zone]} · {expiryText(status)}
        {batch.expiresAt ? ` (${batch.expiresAt})` : ''}
      </ThemedText>
      {tag ? (
        <ThemedText type="smallBold">
          {tag.icon} {tag.label}
        </ThemedText>
      ) : null}
      <View style={styles.actions}>
        <ActionButton
          label={t.inventory.ate}
          accessibilityLabel={`${t.inventory.actions.ate}: ${name}`}
          onPress={() =>
            run(
              () => consumeBatch(db, { batchId: batch.id, action: 'consumed' }),
              t.inventory.done.consumed,
            )
          }
        />
        {product.freezable && batch.zone !== 'freezer' ? (
          <ActionButton
            label={t.inventory.freeze}
            accessibilityLabel={`${t.inventory.actions.freeze}: ${name}`}
            onPress={() =>
              run(
                () =>
                  freezeBatch(db, {
                    batchId: batch.id,
                    expiresAt: product.shelfLifeDays
                      ? addDays(today, Math.max(product.shelfLifeDays, 90))
                      : null,
                  }),
                t.inventory.done.frozen,
              )
            }
          />
        ) : null}
        <ActionButton
          label={t.inventory.threw}
          accessibilityLabel={`${t.inventory.actions.threw}: ${name}`}
          onPress={() =>
            run(
              () => consumeBatch(db, { batchId: batch.id, action: 'thrown' }),
              t.inventory.done.thrown,
            )
          }
        />
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  row: { borderRadius: 16, padding: Spacing.three, gap: Spacing.one },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  name: { flexShrink: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: Spacing.two },
});
