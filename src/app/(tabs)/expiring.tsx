import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { InventoryRow } from '@/components/inventory-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { UndoBar } from '@/components/undo-bar';
import { db } from '@/db/client';
import { listInventory, type InventoryEntry } from '@/db/repositories/inventory';
import { useStockActions } from '@/hooks/use-stock-actions';
import { t } from '@/i18n/es';
import { toDateString } from '@/lib/dates';
import { expiryStatus } from '@/lib/expiry';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/theme';

/** Batches that are expired or expire within this many days are listed. */
const WINDOW_DAYS = 7;

export default function ExpiringScreen() {
  const [entries, setEntries] = useState<InventoryEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const today = toDateString(new Date());

  const load = useCallback(() => {
    try {
      const day = toDateString(new Date());
      setEntries(
        listInventory(db).filter((e) => {
          const s = expiryStatus(e.batch.expiresAt, day);
          return (
            s.kind === 'expired' ||
            s.kind === 'today' ||
            ((s.kind === 'soon' || s.kind === 'ok') && s.days <= WINDOW_DAYS)
          );
        }),
      );
      setError(false);
    } catch {
      setError(true);
    }
    setLoaded(true);
  }, []);

  useFocusEffect(load);
  const { undo, actionError, run, undoLast } = useStockActions(load);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="title" accessibilityRole="header">
          {t.expiring.title}
        </ThemedText>
        {error ? (
          <View style={styles.empty}>
            <ThemedText type="subtitle" style={styles.centered}>
              {t.inventory.errorTitle}
            </ThemedText>
            <ActionButton label={t.inventory.retry} onPress={load} />
          </View>
        ) : loaded && entries.length === 0 ? (
          <View style={styles.empty}>
            <ThemedText type="subtitle" style={styles.centered}>
              {t.expiring.emptyTitle}
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.centered}>
              {t.expiring.emptyBody}
            </ThemedText>
          </View>
        ) : (
          <FlatList
            data={entries}
            keyExtractor={(e) => e.batch.id}
            renderItem={({ item }) => <InventoryRow entry={item} today={today} run={run} />}
            contentContainerStyle={styles.list}
          />
        )}
        {actionError ? (
          <ThemedText accessibilityRole="alert">⚠ {t.inventory.actionError}</ThemedText>
        ) : null}
        {undo ? <UndoBar message={undo.message} onUndo={undoLast} /> : null}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset,
    gap: Spacing.two,
  },
  list: { gap: Spacing.two, paddingVertical: Spacing.two },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.two },
  centered: { textAlign: 'center' },
});
