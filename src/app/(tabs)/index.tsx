import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { CATEGORIES, ZONES, type Category, type Zone } from '@/db/enums';
import { listInventory, type InventoryEntry } from '@/db/repositories/inventory';
import { consumeBatch, freezeBatch, undoMany } from '@/db/repositories/stock';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { addDays, toDateString } from '@/lib/dates';
import { expiryStatus } from '@/lib/expiry';
import { BottomTabInset, MaxContentWidth, MIN_TOUCH_TARGET, Spacing } from '@/theme';

const UNDO_MS = 5000;

type Undo = { message: string; historyIds: string[] };

function formatQuantity(value: number) {
  return String(Math.round(value * 100) / 100).replace('.', ',');
}

function expiryText(expiresAt: string | null, today: string) {
  const status = expiryStatus(expiresAt, today);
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

export default function InventoryScreen() {
  const router = useRouter();
  const theme = useTheme();
  const [entries, setEntries] = useState<InventoryEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [zone, setZone] = useState<Zone | undefined>();
  const [category, setCategory] = useState<Category | undefined>();
  const [search, setSearch] = useState('');
  const [undo, setUndo] = useState<Undo | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
  useEffect(() => () => void (undoTimer.current && clearTimeout(undoTimer.current)), []);

  const showUndo = (message: string, historyIds: string[]) => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo({ message, historyIds });
    undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS);
  };

  const run = (action: () => { historyIds: string[] }, message: string) => {
    try {
      const { historyIds } = action();
      setActionError(false);
      showUndo(message, historyIds);
    } catch {
      setActionError(true);
    }
    load();
  };

  const onUndo = () => {
    if (!undo) return;
    try {
      undoMany(db, undo.historyIds);
      setActionError(false);
    } catch {
      setActionError(true);
    }
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo(null);
    load();
  };

  const today = toDateString(new Date());
  const filtering = !!(zone || category || search.trim());

  const renderItem = ({ item }: { item: InventoryEntry }) => {
    const { batch, product } = item;
    const name = product.name;
    return (
      <ThemedView type="backgroundElement" style={styles.row}>
        <View style={styles.rowHeader}>
          <ThemedText type="subtitle" style={styles.rowName}>
            {name}
          </ThemedText>
          <ThemedText type="smallBold">
            {formatQuantity(batch.quantity)} {t.units[batch.unit]}
          </ThemedText>
        </View>
        <ThemedText themeColor="textSecondary" type="small">
          {t.zones[batch.zone]} · {expiryText(batch.expiresAt, today)}
          {batch.expiresAt ? ` (${batch.expiresAt})` : ''}
        </ThemedText>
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
  };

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
            renderItem={renderItem}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
          />
        )}

        {actionError ? (
          <ThemedText accessibilityRole="alert" style={{ color: theme.text }}>
            ⚠ {t.inventory.actionError}
          </ThemedText>
        ) : null}

        {undo ? (
          <ThemedView
            type="backgroundSelected"
            style={styles.snackbar}
            accessibilityLiveRegion="polite">
            <ThemedText style={styles.rowName}>{undo.message}</ThemedText>
            <ActionButton label={t.inventory.undo} onPress={onUndo} />
          </ThemedView>
        ) : null}

        <ActionButton
          label={`+ ${t.inventory.add}`}
          variant="primary"
          onPress={() => router.push('/add')}
        />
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
  row: { borderRadius: 16, padding: Spacing.three, gap: Spacing.one },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  rowName: { flexShrink: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: Spacing.two },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.two },
  centered: { textAlign: 'center' },
  snackbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    padding: Spacing.two,
    paddingLeft: Spacing.three,
    gap: Spacing.two,
  },
});
