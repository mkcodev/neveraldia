import { useState } from 'react';
import { Pressable, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { DaysBox, ExpiryMeta } from '@/components/days-box';
import { expiryA11yLabel } from '@/components/expiry-display';
import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { UndoBar } from '@/components/undo-bar';
import { db } from '@/db/client';
import type { InventoryEntry } from '@/db/repositories/inventory';
import { consumeBatch, freezeBatch } from '@/db/repositories/stock';
import type { Undo } from '@/hooks/use-stock-actions';
import { usePalette } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { inventoryUi } from '@/i18n/es-inventory';
import { freezerExpiry } from '@/lib/freeze';
import { expiryStatus } from '@/lib/expiry';
import { PRESSED_OPACITY, Radius, ROW_MIN_HEIGHT, Spacing, tabularNums } from '@/theme';

export type Run = (action: () => { historyIds: string[] }, message: string) => void;

export type BatchAction = {
  key: 'ate' | 'freeze' | 'threw';
  label: string;
  accessibilityLabel: string;
  icon: IconName;
  onPress: () => void;
};

export function formatQuantity(value: number) {
  return String(Math.round(value * 100) / 100).replace('.', ',');
}

/** "1,5 kg" with a non-breaking space so the unit never wraps alone. */
export function quantityLabel(entry: InventoryEntry) {
  return `${formatQuantity(entry.batch.quantity)}\u00A0${t.units[entry.batch.unit]}`;
}

/** Stock actions of a batch: eaten, freeze (only if freezable and not frozen), thrown. */
export function batchActions(entry: InventoryEntry, today: string, run: Run): BatchAction[] {
  const { batch, product } = entry;
  const name = product.name;
  const actions: BatchAction[] = [
    {
      key: 'ate',
      label: t.inventory.ate,
      accessibilityLabel: `${t.inventory.actions.ate}: ${name}`,
      icon: 'check',
      onPress: () =>
        run(
          () => consumeBatch(db, { batchId: batch.id, action: 'consumed' }),
          t.inventory.done.consumed,
        ),
    },
  ];
  if (product.freezable && batch.zone !== 'freezer') {
    actions.push({
      key: 'freeze',
      label: t.inventory.freeze,
      accessibilityLabel: `${t.inventory.actions.freeze}: ${name}`,
      icon: 'snow',
      onPress: () =>
        run(
          () =>
            freezeBatch(db, {
              batchId: batch.id,
              expiresAt: freezerExpiry(product.shelfLifeDays, today),
            }),
          t.inventory.done.frozen,
        ),
    });
  }
  actions.push({
    key: 'threw',
    label: t.inventory.threw,
    accessibilityLabel: `${t.inventory.actions.threw}: ${name}`,
    icon: 'trash',
    onPress: () =>
      run(() => consumeBatch(db, { batchId: batch.id, action: 'thrown' }), t.inventory.done.thrown),
  });
  return actions;
}

/** Row of equally wide stock action buttons, shared by inventory rows and expiring cards. */
export function BatchActionButtons({ actions }: { actions: BatchAction[] }) {
  return (
    <View style={styles.actions}>
      {actions.map((action) => (
        <ActionButton
          key={action.key}
          size="sm"
          icon={action.icon}
          label={action.label}
          accessibilityLabel={action.accessibilityLabel}
          onPress={action.onPress}
          style={styles.action}
        />
      ))}
    </View>
  );
}

type FeedbackProps = { actionError: boolean; undo: Undo | null; onUndo: () => void };

/**
 * Floating feedback of stock actions (error banner and undo bar), anchored to the bottom
 * of its positioned parent. `bottom` lets screens lift it above the add bar.
 */
export function StockFeedback({
  actionError,
  undo,
  onUndo,
  bottom = Spacing.twoHalf,
}: FeedbackProps & { bottom?: number }) {
  const { expiry } = usePalette();
  if (!actionError && !undo) return null;
  return (
    <View style={[styles.feedback, { bottom }]} pointerEvents="box-none">
      {actionError ? (
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
          style={[styles.error, { backgroundColor: expiry.expired.bg }]}>
          <Icon name="alert" size={20} color={expiry.expired.fg} />
          <ThemedText type="callout" style={[styles.errorText, { color: expiry.expired.fg }]}>
            {t.inventory.actionError}
          </ThemedText>
        </View>
      ) : null}
      {undo ? <UndoBar message={undo.message} onUndo={onUndo} /> : null}
    </View>
  );
}

type Props = { entry: InventoryEntry; today: string; run: Run };

/**
 * Dense inventory row: days box, name + expiry meta, quantity.
 * Tapping it reveals the stock actions; screen readers also get them as custom actions.
 */
export function InventoryRow({ entry, today, run }: Props) {
  const [expanded, setExpanded] = useState(false);
  const { batch, product } = entry;
  const status = expiryStatus(batch.expiresAt, today);
  const quantity = quantityLabel(entry);
  const actions = batchActions(entry, today, run);

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    actions.find((action) => action.key === event.nativeEvent.actionName)?.onPress();
  };

  return (
    <View>
      <Pressable
        onPress={() => setExpanded((value) => !value)}
        accessibilityRole="button"
        accessibilityLabel={inventoryUi.row.a11yLabel(
          product.name,
          quantity,
          expiryA11yLabel(status, batch.expiresAt),
        )}
        accessibilityHint={expanded ? inventoryUi.row.hideActions : inventoryUi.row.showActions}
        accessibilityState={{ expanded }}
        accessibilityActions={actions.map((action) => ({
          name: action.key,
          label: action.accessibilityLabel,
        }))}
        onAccessibilityAction={onAccessibilityAction}
        style={({ pressed }) => [styles.row, { opacity: pressed ? PRESSED_OPACITY : 1 }]}>
        <DaysBox status={status} expiresAt={batch.expiresAt} />
        <View style={styles.main}>
          <ThemedText type="body" numberOfLines={2}>
            {product.name}
          </ThemedText>
          <ExpiryMeta status={status} expiresAt={batch.expiresAt} />
        </View>
        <ThemedText type="section" style={tabularNums}>
          {quantity}
        </ThemedText>
      </Pressable>
      {expanded ? (
        <View style={styles.expanded}>
          <BatchActionButtons actions={actions} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: ROW_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    paddingVertical: Spacing.two + Spacing.half,
    paddingLeft: Spacing.two + Spacing.half,
    paddingRight: 14,
  },
  main: { flex: 1, minWidth: 0, gap: 3 },
  expanded: {
    paddingHorizontal: Spacing.two + Spacing.half,
    paddingBottom: Spacing.two + Spacing.half,
  },
  actions: { flexDirection: 'row', gap: Spacing.two },
  action: { flex: 1, paddingHorizontal: Spacing.two },
  feedback: {
    position: 'absolute',
    left: Spacing.twoHalf,
    right: Spacing.twoHalf,
    gap: Spacing.two,
  },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.md,
  },
  errorText: { flex: 1 },
});
