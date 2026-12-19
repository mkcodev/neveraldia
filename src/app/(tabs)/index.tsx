import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { Chip } from '@/components/chip';
import { InventoryRow } from '@/components/inventory-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { UndoBar } from '@/components/undo-bar';
import { db } from '@/db/client';
import { CATEGORIES, ZONES, type Category, type Zone } from '@/db/enums';
import { listInventory, type InventoryEntry } from '@/db/repositories/inventory';
import { useStockActions } from '@/hooks/use-stock-actions';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { toDateString } from '@/lib/dates';
import { BottomTabInset, MaxContentWidth, MIN_TOUCH_TARGET, Spacing } from '@/theme';

export default function InventoryScreen() {
  const router = useRouter();
  const theme = useTheme();
  const [entries, setEntries] = useState<InventoryEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [zone, setZone] = useState<Zone | undefined>();
  const [category, setCategory] = useState<Category | undefined>();
  const [search, setSearch] = useState('');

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

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="title" accessibilityRole="header">
          {t.inventory.title}
        </ThemedText>

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t.inventory.searchPlaceholder}
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel={t.inventory.searchLabel}
          returnKeyType="search"
          style={[
            styles.input,
            {
              color: theme.text,
              borderColor: theme.border,
              backgroundColor: theme.backgroundElement,
            },
          ]}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}>
          <Chip label={t.inventory.all} selected={!zone} onPress={() => setZone(undefined)} />
          {ZONES.map((z) => (
            <Chip
              key={z}
              label={t.zones[z]}
              selected={zone === z}
              onPress={() => setZone(zone === z ? undefined : z)}
            />
          ))}
        </ScrollView>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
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

        {error ? (
          <View style={styles.empty}>
            <ThemedText type="subtitle" style={styles.centered}>
              {t.inventory.errorTitle}
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.centered}>
              {t.inventory.errorBody}
            </ThemedText>
            <ActionButton label={t.inventory.retry} onPress={load} />
          </View>
        ) : loaded && entries.length === 0 ? (
          <View style={styles.empty}>
            <ThemedText type="subtitle" style={styles.centered}>
              {filtering ? t.inventory.noResultsTitle : t.inventory.emptyTitle}
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.centered}>
              {filtering ? t.inventory.noResultsBody : t.inventory.emptyBody}
            </ThemedText>
          </View>
        ) : (
          <FlatList
            data={entries}
            keyExtractor={(e) => e.batch.id}
            renderItem={({ item }) => <InventoryRow entry={item} today={today} run={run} />}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
          />
        )}

        {actionError ? (
          <ThemedText accessibilityRole="alert">⚠ {t.inventory.actionError}</ThemedText>
        ) : null}
        {undo ? <UndoBar message={undo.message} onUndo={undoLast} /> : null}

        <View style={styles.addRow}>
          <ActionButton
            label={`+ ${t.inventory.add}`}
            variant="primary"
            onPress={() => router.push('/add')}
          />
          <ActionButton label={t.inventory.scan} onPress={() => router.push('/scan')} />
          <ActionButton label={t.inventory.quick} onPress={() => router.push('/quick')} />
        </View>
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
  input: {
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  chips: { gap: Spacing.two, paddingVertical: Spacing.one },
  list: { gap: Spacing.two, paddingVertical: Spacing.two },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.two },
  centered: { textAlign: 'center' },
  addRow: { flexDirection: 'row', gap: Spacing.two, flexWrap: 'wrap' },
});
