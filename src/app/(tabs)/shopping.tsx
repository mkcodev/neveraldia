import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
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
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { toDateString } from '@/lib/dates';
import type { ReverseResult } from '@/lib/reverse-shopping';
import { rescheduleExpiryNotifications } from '@/notifications';
import { BottomTabInset, MaxContentWidth, MIN_TOUCH_TARGET, Spacing } from '@/theme';

const recipes = loadRecipes();

function quantityText(item: ShoppingItem) {
  return item.quantity
    ? `${String(Math.round(item.quantity * 100) / 100).replace('.', ',')} ${item.unit ?? ''}`.trim()
    : '';
}

export default function ShoppingScreen() {
  const theme = useTheme();
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [reverse, setReverse] = useState<ReverseResult | null>(null);
  const [name, setName] = useState('');
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [undo, setUndo] = useState<string[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(() => {
    try {
      syncMinStockItems(db);
      setItems(listShopping(db));
      setReverse(reverseSuggestions(db, toDateString(new Date()), recipes));
      setError(null);
    } catch {
      setError(t.shopping.errors.load);
    }
  }, []);
  useFocusEffect(load);

  const act = (fn: () => void) => {
    try {
      fn();
      setError(null);
    } catch {
      setError(t.shopping.errors.save);
    }
    load();
  };

  const add = () => {
    if (!name.trim()) {
      setError(t.shopping.errors.add);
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

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ThemedText type="title" accessibilityRole="header">
            {t.shopping.title}
          </ThemedText>

          <View style={styles.addRow}>
            <TextInput
              value={name}
              onChangeText={setName}
              onSubmitEditing={add}
              placeholder={t.shopping.addPlaceholder}
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel={t.shopping.addLabel}
              returnKeyType="done"
              style={[
                styles.input,
                {
                  color: theme.text,
                  borderColor: theme.border,
                  backgroundColor: theme.backgroundElement,
                },
              ]}
            />
            <ActionButton label={t.shopping.add} variant="primary" onPress={add} />
          </View>
          {error ? <ThemedText accessibilityRole="alert">⚠ {error}</ThemedText> : null}

          {items.length === 0 ? (
            <ThemedText themeColor="textSecondary">{t.shopping.emptyBody}</ThemedText>
          ) : null}

          {pending.length > 0 ? (
            <View style={styles.section}>
              <ThemedText type="smallBold" accessibilityRole="header">
                {t.shopping.pending}
              </ThemedText>
              {pending.map((item) => (
                <ThemedView key={item.id} type="backgroundElement" style={styles.card}>
                  <ThemedText type="subtitle">{item.name}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {[quantityText(item), item.reason].filter(Boolean).join(' · ')}
                  </ThemedText>
                  <View style={styles.buttons}>
                    <ActionButton
                      label={t.shopping.bought}
                      accessibilityLabel={t.shopping.boughtAccessibility(item.name)}
                      variant="primary"
                      onPress={() => act(() => setChecked(db, item.id, true))}
                    />
                    <ActionButton
                      label={t.shopping.remove}
                      accessibilityLabel={t.shopping.removeAccessibility(item.name)}
                      onPress={() => act(() => removeShoppingItem(db, item.id))}
                    />
                  </View>
                </ThemedView>
              ))}
            </View>
          ) : null}

          {done.length > 0 ? (
            <View style={styles.section}>
              <ThemedText type="smallBold" accessibilityRole="header">
                {t.shopping.boughtSection}
              </ThemedText>
              {done.map((item) => (
                <ThemedView key={item.id} type="backgroundElement" style={styles.card}>
                  <ThemedText type="subtitle">✓ {item.name}</ThemedText>
                  <TextInput
                    value={prices[item.id] ?? ''}
                    onChangeText={(v) => setPrices((p) => ({ ...p, [item.id]: v }))}
                    placeholder={t.shopping.price}
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="decimal-pad"
                    accessibilityLabel={`${t.shopping.price}: ${item.name}`}
                    style={[
                      styles.input,
                      {
                        color: theme.text,
                        borderColor: theme.border,
                        backgroundColor: theme.background,
                      },
                    ]}
                  />
                  <View style={styles.buttons}>
                    <ActionButton
                      label={t.shopping.toInventory}
                      accessibilityLabel={t.shopping.toInventoryAccessibility(item.name)}
                      variant="primary"
                      onPress={() => move(item)}
                    />
                    <ActionButton
                      label={t.shopping.notBought}
                      accessibilityLabel={t.shopping.notBoughtAccessibility(item.name)}
                      onPress={() => act(() => setChecked(db, item.id, false))}
                    />
                  </View>
                </ThemedView>
              ))}
              <ActionButton
                label={t.shopping.clearChecked}
                onPress={() => act(() => clearChecked(db))}
              />
            </View>
          ) : null}

          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText type="subtitle" accessibilityRole="header">
              {t.shopping.reverseTitle}
            </ThemedText>
            {recipes.length === 0 ? (
              <ThemedText themeColor="textSecondary">{t.shopping.reverseNoRecipes}</ThemedText>
            ) : reverse && reverse.suggestions.length > 0 ? (
              <View style={styles.section}>
                <ThemedText themeColor="textSecondary">{t.shopping.reverseBody}</ThemedText>
                {reverse.suggestions.map((s) => (
                  <View key={s.normalizedName} style={styles.suggestion}>
                    <ThemedText style={styles.suggestionText}>
                      • {s.name} → {s.recipes.map((r) => r.name).join(', ')}
                    </ThemedText>
                    <ActionButton
                      label={t.shopping.addSuggestion}
                      accessibilityLabel={t.shopping.addSuggestionAccessibility(s.name)}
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
                {reverse.alreadyHave.length > 0 ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {t.shopping.alreadyHave(reverse.alreadyHave)}
                  </ThemedText>
                ) : null}
              </View>
            ) : (
              <ThemedText themeColor="textSecondary">{t.shopping.reverseEmpty}</ThemedText>
            )}
          </ThemedView>
        </ScrollView>
        {undo ? <UndoBar message={t.shopping.moved} onUndo={onUndo} /> : null}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingBottom: BottomTabInset },
  content: { padding: Spacing.four, gap: Spacing.three },
  addRow: { flexDirection: 'row', gap: Spacing.two, alignItems: 'center' },
  input: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  section: { gap: Spacing.two },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  suggestion: { gap: Spacing.one },
  suggestionText: { flexShrink: 1 },
});
