import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { Icon, type IconName } from '@/components/icon';
import { ListGroup } from '@/components/list-group';
import { ScreenHeader } from '@/components/screen-header';
import { StatusMessage } from '@/components/status-message';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { UndoBar } from '@/components/undo-bar';
import { db } from '@/db/client';
import { loadRecipes, reverseSuggestions } from '@/db/repositories/recipes';
import {
  addShoppingItem,
  clearChecked,
  listShopping,
  moveToInventory,
  removeShoppingItem,
  setChecked,
  syncMinStockItems,
  type ShoppingItem,
} from '@/db/repositories/shopping';
import { undoMany } from '@/db/repositories/stock';
import { usePalette, useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { toDateString } from '@/lib/dates';
import type { ReverseResult } from '@/lib/reverse-shopping';
import { rescheduleExpiryNotifications } from '@/notifications';
import {
  BottomTabInset,
  MaxContentWidth,
  MIN_TOUCH_TARGET,
  PRESSED_OPACITY,
  Radius,
  Spacing,
  tabularNums,
  Typography,
} from '@/theme';

const recipes = loadRecipes();

function quantityText(item: ShoppingItem) {
  return item.quantity
    ? `${String(Math.round(item.quantity * 100) / 100).replace('.', ',')} ${item.unit ?? ''}`.trim()
    : '';
}

/** Uppercase section title with an optional item count; announced as one header. */
function SectionHeading({ title, count }: { title: string; count?: number }) {
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={count === undefined ? title : t.ui.sectionLabel(title, count)}
      style={styles.sectionHeading}>
      <ThemedText type="overline" themeColor="textSecondary" style={styles.flex}>
        {title}
      </ThemedText>
      {count !== undefined ? (
        <ThemedText type="meta" themeColor="textSecondary" style={tabularNums}>
          {count}
        </ThemedText>
      ) : null}
    </View>
  );
}

/** Inline error with icon and text, so it never relies on colour alone. */
function InlineError({ message }: { message: string }) {
  const { expiry } = usePalette();
  const colors = expiry.expired;
  return (
    <View accessibilityRole="alert" style={[styles.alert, { backgroundColor: colors.bg }]}>
      <Icon name="alert" size={20} color={colors.fg} />
      <ThemedText type="callout" style={[styles.flex, { color: colors.fg }]}>
        {message}
      </ThemedText>
    </View>
  );
}

/** 44×44 checkbox; checked state is shown by a check mark, not only by fill. */
function CheckBox({
  checked,
  accessibilityLabel,
  onPress,
}: {
  checked: boolean;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked }}
      style={({ pressed }) => [styles.touch, { opacity: pressed ? PRESSED_OPACITY : 1 }]}>
      <View
        style={[
          styles.box,
          checked
            ? { backgroundColor: theme.primary, borderColor: theme.primary }
            : { borderColor: theme.textSecondary },
        ]}>
        {checked ? <Icon name="check" size={18} color={theme.onPrimary} /> : null}
      </View>
    </Pressable>
  );
}

function IconButton({
  icon,
  accessibilityLabel,
  onPress,
}: {
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.touch,
        styles.iconButton,
        { backgroundColor: theme.surfaceMuted, opacity: pressed ? PRESSED_OPACITY : 1 },
      ]}>
      <Icon name={icon} size={20} color={theme.text} />
    </Pressable>
  );
}

export default function ShoppingScreen() {
  const theme = useTheme();
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [reverse, setReverse] = useState<ReverseResult | null>(null);
  const [name, setName] = useState('');
  const [prices, setPrices] = useState<Record<string, string>>({});
  // Add/save failures only; a load failure is `loadFailed` and has its own status message.
  const [actionError, setActionError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [undo, setUndo] = useState<string[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(() => {
    try {
      syncMinStockItems(db);
      setItems(listShopping(db));
      setReverse(reverseSuggestions(db, toDateString(new Date()), recipes));
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
    setLoaded(true);
  }, []);
  useFocusEffect(
    useCallback(() => {
      setActionError(null);
      load();
    }, [load]),
  );

  const act = (fn: () => void) => {
    try {
      fn();
      setActionError(null);
    } catch {
      setActionError(t.shopping.errors.save);
    }
    load();
  };

  const add = () => {
    if (!name.trim()) {
      setActionError(t.shopping.errors.add);
      return;
    }
    act(() => {
      addShoppingItem(db, { name });
      setName('');
    });
  };

  const move = (item: ShoppingItem) =>
    act(() => {
      const price = Number((prices[item.id] ?? '').replace(',', '.'));
      const { historyIds } = moveToInventory(db, item.id, toDateString(new Date()), {
        price: price > 0 ? price : null,
      });
      setUndo(historyIds);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setUndo(null), 5000);
      void rescheduleExpiryNotifications();
    });

  const onUndo = () => {
    if (!undo) return;
    act(() => {
      undoMany(db, undo);
      setUndo(null);
      void rescheduleExpiryNotifications();
    });
  };

  const pending = items.filter((i) => !i.checked);
  const done = items.filter((i) => i.checked);
  const inputColors = { color: theme.text, borderColor: theme.border };

  const renderStatus = () => {
    if (!loaded) return <StatusMessage kind="loading" heading={t.shopping.loading} />;
    if (loadFailed)
      return (
        <StatusMessage
          kind="error"
          heading={t.shopping.errors.load}
          body={t.shopping.errorBody}
          action={{ label: t.ui.retry, onPress: load }}
        />
      );
    if (items.length === 0)
      return (
        <StatusMessage icon="cart" heading={t.shopping.emptyTitle} body={t.shopping.emptyBody} />
      );
    return null;
  };

  const showLists = loaded && !loadFailed;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ScreenHeader
            title={t.shopping.title}
            subtitle={
              showLists && items.length > 0
                ? t.shopping.summary(pending.length, done.length)
                : undefined
            }
          />

          <View style={styles.body}>
            <View style={styles.addRow}>
              <View style={[styles.field, { backgroundColor: theme.surface, ...inputColors }]}>
                <Icon name="plus" size={20} color={theme.textSecondary} />
                <TextInput
                  value={name}
                  onChangeText={setName}
                  onSubmitEditing={add}
                  placeholder={t.shopping.addPlaceholder}
                  placeholderTextColor={theme.textSecondary}
                  accessibilityLabel={t.shopping.addLabel}
                  returnKeyType="done"
                  style={[styles.fieldInput, { color: theme.text }]}
                />
              </View>
              <ActionButton label={t.shopping.add} variant="primary" onPress={add} />
            </View>

            {actionError ? <InlineError message={actionError} /> : null}

            {renderStatus()}

            {showLists && pending.length > 0 ? (
              <View>
                <SectionHeading title={t.shopping.pending} count={pending.length} />
                <ListGroup>
                  {pending.map((item) => {
                    const meta = [quantityText(item), item.reason].filter(Boolean).join(' · ');
                    return (
                      <View key={item.id} style={styles.row}>
                        <CheckBox
                          checked={false}
                          accessibilityLabel={t.shopping.boughtAccessibility(item.name)}
                          onPress={() => act(() => setChecked(db, item.id, true))}
                        />
                        <View style={styles.main}>
                          <ThemedText type="body">{item.name}</ThemedText>
                          {meta ? (
                            <ThemedText type="meta" themeColor="textSecondary" style={tabularNums}>
                              {meta}
                            </ThemedText>
                          ) : null}
                        </View>
                        <IconButton
                          icon="trash"
                          accessibilityLabel={t.shopping.removeAccessibility(item.name)}
                          onPress={() => act(() => removeShoppingItem(db, item.id))}
                        />
                      </View>
                    );
                  })}
                </ListGroup>
              </View>
            ) : null}

            {showLists && done.length > 0 ? (
              <View>
                <SectionHeading title={t.shopping.boughtSection} count={done.length} />
                <ListGroup>
                  {done.map((item) => (
                    <View key={item.id} style={styles.boughtRow}>
                      <View style={styles.rowTop}>
                        <CheckBox
                          checked
                          accessibilityLabel={t.shopping.notBoughtAccessibility(item.name)}
                          onPress={() => act(() => setChecked(db, item.id, false))}
                        />
                        <View style={styles.main}>
                          <ThemedText type="body" themeColor="textSecondary" style={styles.struck}>
                            {item.name}
                          </ThemedText>
                          {quantityText(item) ? (
                            <ThemedText type="meta" themeColor="textSecondary" style={tabularNums}>
                              {quantityText(item)}
                            </ThemedText>
                          ) : null}
                        </View>
                      </View>
                      <View style={styles.moveRow}>
                        <TextInput
                          value={prices[item.id] ?? ''}
                          onChangeText={(v) => setPrices((p) => ({ ...p, [item.id]: v }))}
                          placeholder={t.shopping.price}
                          placeholderTextColor={theme.textSecondary}
                          keyboardType="decimal-pad"
                          accessibilityLabel={`${t.shopping.price}: ${item.name}`}
                          style={[
                            styles.priceInput,
                            { backgroundColor: theme.background, ...inputColors },
                          ]}
                        />
                        <ActionButton
                          label={t.shopping.toInventory}
                          accessibilityLabel={t.shopping.toInventoryAccessibility(item.name)}
                          variant="primary"
                          size="sm"
                          icon="fridge"
                          onPress={() => move(item)}
                        />
                      </View>
                    </View>
                  ))}
                </ListGroup>
                <ActionButton
                  label={t.shopping.clearChecked}
                  size="sm"
                  icon="trash"
                  onPress={() => act(() => clearChecked(db))}
                  style={styles.clear}
                />
              </View>
            ) : null}

            {showLists ? (
              <View>
                <SectionHeading title={t.shopping.reverseTitle} />
                {recipes.length === 0 ? (
                  <ListGroup>
                    <ThemedText type="callout" themeColor="textSecondary" style={styles.note}>
                      {t.shopping.reverseNoRecipes}
                    </ThemedText>
                  </ListGroup>
                ) : reverse && reverse.suggestions.length > 0 ? (
                  <View style={styles.gap}>
                    <ThemedText type="callout" themeColor="textSecondary" style={styles.intro}>
                      {t.shopping.reverseBody}
                    </ThemedText>
                    <ListGroup>
                      {reverse.suggestions.map((s) => (
                        <View key={s.normalizedName} style={styles.row}>
                          <View style={[styles.main, styles.suggestionMain]}>
                            <ThemedText type="body">{s.name}</ThemedText>
                            <ThemedText type="meta" themeColor="textSecondary">
                              {t.shopping.forRecipes(s.recipes.map((r) => r.name))}
                            </ThemedText>
                          </View>
                          <ActionButton
                            label={t.shopping.add}
                            accessibilityLabel={t.shopping.addSuggestionAccessibility(s.name)}
                            size="sm"
                            icon="plus"
                            onPress={() =>
                              act(() => {
                                addShoppingItem(db, {
                                  name: s.name,
                                  quantity: s.quantity,
                                  unit: s.unit,
                                  source: 'reverse',
                                  reason: s.reason,
                                  recipeId: s.recipes[0]?.id ?? null,
                                });
                              })
                            }
                          />
                        </View>
                      ))}
                    </ListGroup>
                    {reverse.alreadyHave.length > 0 ? (
                      <View style={styles.haveRow}>
                        <Icon name="check" size={16} color={theme.textSecondary} />
                        <ThemedText type="meta" themeColor="textSecondary" style={styles.flex}>
                          {t.shopping.alreadyHave(reverse.alreadyHave)}
                        </ThemedText>
                      </View>
                    ) : null}
                  </View>
                ) : (
                  <ListGroup>
                    <ThemedText type="callout" themeColor="textSecondary" style={styles.note}>
                      {t.shopping.reverseEmpty}
                    </ThemedText>
                  </ListGroup>
                )}
              </View>
            ) : null}
          </View>
        </ScrollView>
        {undo ? (
          <View style={styles.undo}>
            <UndoBar message={t.shopping.moved} onUndo={onUndo} />
          </View>
        ) : null}
      </SafeAreaView>
    </ThemedView>
  );
}

/** Left inset that aligns secondary content with the row text after the checkbox. */
const TEXT_INSET = MIN_TOUCH_TARGET + Spacing.twoHalf;

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingBottom: BottomTabInset },
  content: { paddingBottom: Spacing.four },
  body: { paddingHorizontal: Spacing.three, gap: Spacing.twoHalf },
  flex: { flex: 1 },
  gap: { gap: Spacing.two },
  addRow: { flexDirection: 'row', gap: Spacing.two, alignItems: 'center' },
  field: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.half,
    paddingHorizontal: Spacing.twoHalf,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  fieldInput: {
    flex: 1,
    minHeight: 46,
    fontSize: Typography.body.fontSize,
    fontWeight: Typography.callout.fontWeight,
  },
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.twoHalf,
    borderRadius: Radius.md,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.one + Spacing.half,
    paddingHorizontal: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: 64,
    paddingVertical: Spacing.two,
    paddingLeft: Spacing.one,
    paddingRight: Spacing.twoHalf,
  },
  boughtRow: {
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingLeft: Spacing.one,
    paddingRight: Spacing.twoHalf,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.twoHalf },
  main: { flex: 1, minWidth: 0, gap: Spacing.half },
  suggestionMain: { paddingLeft: Spacing.two },
  struck: { textDecorationLine: 'line-through', fontWeight: '500' },
  touch: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: Radius.xs,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButton: { borderRadius: Radius.sm },
  moveRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
    paddingLeft: TEXT_INSET,
  },
  priceInput: {
    flex: 1,
    minWidth: 140,
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.twoHalf,
    fontSize: Typography.body.fontSize,
    ...tabularNums,
  },
  clear: { alignSelf: 'flex-start', marginTop: Spacing.two },
  intro: { fontWeight: '500', paddingHorizontal: Spacing.one },
  note: { fontWeight: '500', padding: Spacing.twoHalf },
  haveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + Spacing.half,
    paddingHorizontal: Spacing.one,
  },
  undo: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
});
