import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ExpiringCard } from '@/components/expiring-card';
import { StockFeedback } from '@/components/inventory-row';
import { Icon, type IconName } from '@/components/icon';
import { ScreenHeader } from '@/components/screen-header';
import { StatusMessage } from '@/components/status-message';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { listInventory, type InventoryEntry } from '@/db/repositories/inventory';
import { useStockActions } from '@/hooks/use-stock-actions';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { inventoryUi } from '@/i18n/es-inventory';
import { toDateString } from '@/lib/dates';
import { expiryStatus } from '@/lib/expiry';
import { ADD_BAR_HEIGHT, BottomTabInset, MaxContentWidth, Spacing } from '@/theme';

/** Batches that are expired or expire within this many days are listed. */
const WINDOW_DAYS = 7;

type Group = 'expired' | 'today' | 'week';
type Section = { key: Group; title: string; icon: IconName; data: InventoryEntry[] };

const GROUP_ICONS: Record<Group, IconName> = { expired: 'expired', today: 'clock', week: 'clock' };

function groupOf(entry: InventoryEntry, today: string): Group {
  const kind = expiryStatus(entry.batch.expiresAt, today).kind;
  return kind === 'expired' ? 'expired' : kind === 'today' ? 'today' : 'week';
}

export default function ExpiringScreen() {
  const theme = useTheme();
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

  const sections = useMemo<Section[]>(() => {
    const groups: Group[] = ['expired', 'today', 'week'];
    return groups
      .map((key) => ({
        key,
        title: inventoryUi.expiring.groups[key],
        icon: GROUP_ICONS[key],
        data: entries.filter((e) => groupOf(e, today) === key),
      }))
      .filter((section) => section.data.length > 0);
  }, [entries, today]);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title={t.expiring.title} subtitle={inventoryUi.expiring.subtitle} />
        <View style={styles.body}>
          {error ? (
            <StatusMessage
              kind="error"
              heading={t.inventory.errorTitle}
              body={t.inventory.errorBody}
              action={{ label: t.inventory.retry, onPress: load }}
            />
          ) : !loaded ? (
            <StatusMessage kind="loading" heading={t.ui.loading} />
          ) : entries.length === 0 ? (
            <StatusMessage
              icon="check"
              heading={t.expiring.emptyTitle}
              body={t.expiring.emptyBody}
            />
          ) : (
            <SectionList
              style={styles.fill}
              sections={sections}
              keyExtractor={(e) => e.batch.id}
              stickySectionHeadersEnabled={false}
              renderSectionHeader={({ section }) => (
                <View accessibilityRole="header" accessible style={styles.sectionHeader}>
                  <Icon name={section.icon} size={18} color={theme.text} />
                  <ThemedText type="section">{section.title}</ThemedText>
                </View>
              )}
              renderItem={({ item }) => (
                <View style={styles.item}>
                  <ExpiringCard entry={item} today={today} run={run} />
                </View>
              )}
              contentContainerStyle={styles.list}
            />
          )}

          <StockFeedback actionError={actionError} undo={undo} onUndo={undoLast} />
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingBottom: BottomTabInset },
  body: { flex: 1, justifyContent: 'center' },
  fill: { flex: 1 },
  list: { paddingHorizontal: Spacing.three, paddingBottom: ADD_BAR_HEIGHT + Spacing.twoHalf },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
    paddingHorizontal: Spacing.one,
  },
  item: { marginBottom: Spacing.two + Spacing.half },
});
