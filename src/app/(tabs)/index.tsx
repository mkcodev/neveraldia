import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip } from '@/components/chip';
import { ExpiryAlert } from '@/components/expiry-alert';
import { summarizeExpiry } from '@/components/expiry-display';
import { AddBar } from '@/components/add-bar';
import { InventoryRow, StockFeedback } from '@/components/inventory-row';
import { ListGroup } from '@/components/list-group';
import { ScreenHeader } from '@/components/screen-header';
import { SearchField } from '@/components/search-field';
import { StatusMessage } from '@/components/status-message';
import { ThemedView } from '@/components/themed-view';
import { ZoneHeading } from '@/components/zone-heading';
import { ZoneSelector, type ZoneFilter } from '@/components/zone-selector';
import { ZoneSummary } from '@/components/zone-summary';
import { db } from '@/db/client';
import { CATEGORIES, ZONES, type Category, type Zone } from '@/db/enums';
import { listInventory, type InventoryEntry } from '@/db/repositories/inventory';
import { useStockActions } from '@/hooks/use-stock-actions';
import { t } from '@/i18n/es';
import { inventoryUi } from '@/i18n/es-inventory';
import { toDateString } from '@/lib/dates';
import { expiryStatus } from '@/lib/expiry';
import { ADD_BAR_HEIGHT, BottomTabInset, MaxContentWidth, Spacing } from '@/theme';

type ZoneGroup = { zone: Zone; entries: InventoryEntry[] };

export default function InventoryScreen() {
  const router = useRouter();
  const [entries, setEntries] = useState<InventoryEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [zoneFilter, setZoneFilter] = useState<ZoneFilter>('all');
  const [category, setCategory] = useState<Category | undefined>();
  const [search, setSearch] = useState('');
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const zone = zoneFilter === 'all' ? undefined : zoneFilter;

  const load = useCallback(() => {
    try {
      setEntries(listInventory(db, { zone, category, search }));
      setError(false);
    } catch {
      setError(true);
    }
    setLoaded(true);
  }, [zone, category, search]);

  useFocusEffect(load);
  const { undo, actionError, run, undoLast } = useStockActions(load);

  const today = toDateString(new Date());
  const filtering = !!(zone || category || search.trim());
  // An active category filter stays visible even when the panel is closed.
  const showCategories = categoriesOpen || !!category;

  // Entries keep the repository's soonest-expiring-first order inside each zone.
  const groups = useMemo<ZoneGroup[]>(
    () =>
      ZONES.map((z) => ({ zone: z, entries: entries.filter((e) => e.batch.zone === z) })).filter(
        (group) => group.entries.length > 0,
      ),
    [entries],
  );
  const summary = useMemo(
    () => summarizeExpiry(entries.map((e) => expiryStatus(e.batch.expiresAt, today))),
    [entries, today],
  );

  let content;
  if (error) {
    content = (
      <StatusMessage
        kind="error"
        heading={t.inventory.errorTitle}
        body={t.inventory.errorBody}
        action={{ label: t.inventory.retry, onPress: load }}
      />
    );
  } else if (!loaded) {
    content = <StatusMessage kind="loading" heading={t.ui.loading} />;
  } else if (entries.length === 0) {
    content = filtering ? (
      <StatusMessage
        icon="search"
        heading={t.inventory.noResultsTitle}
        body={t.inventory.noResultsBody}
      />
    ) : (
      <StatusMessage icon="fridge" heading={t.inventory.emptyTitle} body={t.inventory.emptyBody} />
    );
  } else {
    content = groups.map((group) => (
      <View key={group.zone}>
        <ZoneHeading zone={group.zone} count={group.entries.length} />
        <ListGroup>
          {group.entries.map((entry) => (
            <InventoryRow key={entry.batch.id} entry={entry} today={today} run={run} />
          ))}
        </ListGroup>
      </View>
    ));
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.body}>
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag">
            <ScreenHeader
              title={t.inventory.title}
              action={{
                icon: 'sliders',
                accessibilityLabel: categoriesOpen
                  ? inventoryUi.inventory.hideCategories
                  : inventoryUi.inventory.showCategories,
                onPress: () => setCategoriesOpen((open) => !open),
              }}
            />
            <View style={styles.controls}>
              <SearchField
                value={search}
                onChangeText={setSearch}
                placeholder={
                  zone ? inventoryUi.inventory.searchIn[zone] : t.inventory.searchPlaceholder
                }
                accessibilityLabel={t.inventory.searchLabel}
              />
              <ZoneSelector value={zoneFilter} onChange={setZoneFilter} />
            </View>

            {showCategories ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                accessibilityLabel={inventoryUi.inventory.categoryLabel}
                contentContainerStyle={styles.chips}>
                <Chip
                  label={t.inventory.all}
                  selected={!category}
                  onPress={() => setCategory(undefined)}
                />
                {CATEGORIES.map((c) => (
                  <Chip
                    key={c}
                    label={t.categories[c]}
                    selected={category === c}
                    onPress={() => setCategory(category === c ? undefined : c)}
                  />
                ))}
              </ScrollView>
            ) : null}

            {loaded && !error && entries.length > 0 ? (
              zone ? (
                <View style={styles.banner}>
                  <ZoneSummary zone={zone} summary={summary} />
                </View>
              ) : !filtering && summary.week > 0 ? (
                <View style={styles.banner}>
                  <ExpiryAlert
                    week={summary.week}
                    expired={summary.expired}
                    onPress={() => router.push('/expiring')}
                  />
                </View>
              ) : null
            ) : null}

            <View style={[styles.content, entries.length === 0 && styles.centered]}>{content}</View>
          </ScrollView>

          <StockFeedback
            actionError={actionError}
            undo={undo}
            onUndo={undoLast}
            bottom={ADD_BAR_HEIGHT + Spacing.twoHalf * 2}
          />
          <AddBar
            onScan={() => router.push('/scan')}
            onManual={() => router.push('/add')}
            onWrite={() => router.push('/quick')}
          />
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingBottom: BottomTabInset },
  body: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: ADD_BAR_HEIGHT + Spacing.twoHalf * 2 },
  controls: { paddingHorizontal: Spacing.three, gap: Spacing.twoHalf },
  chips: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.twoHalf,
  },
  banner: { paddingHorizontal: Spacing.three, paddingTop: Spacing.twoHalf },
  content: { paddingHorizontal: Spacing.three },
  centered: { flex: 1, justifyContent: 'center' },
});
