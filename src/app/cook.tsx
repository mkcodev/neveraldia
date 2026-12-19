import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { UNITS, type Unit } from '@/db/enums';
import { ApplyError, previewItems } from '@/db/repositories/quick';
import {
  cookRecipe,
  loadRecipes,
  loadStock,
  matchRecipe,
  planCook,
} from '@/db/repositories/recipes';
import { undoMany } from '@/db/repositories/stock';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { toDateString } from '@/lib/dates';
import { rescheduleExpiryNotifications } from '@/notifications';
import { MaxContentWidth, MIN_TOUCH_TARGET, Spacing } from '@/theme';

type Line = { lineId: number; name: string; quantity: string; unit: Unit; needsAmount: boolean };

export default function CookScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const recipe = useMemo(() => loadRecipes().find((r) => r.id === id), [id]);
  const [servings, setServings] = useState(String(recipe?.servings ?? 1));
  const [lines, setLines] = useState<Line[]>(() => {
    if (!recipe) return [];
    try {
      return planCook(matchRecipe(recipe, loadStock(db)), recipe.servings).map((l, i) => ({
        lineId: i,
        name: l.name,
        quantity: String(l.quantity).replace('.', ','),
        unit: l.unit,
        needsAmount: l.needsAmount,
      }));
    } catch {
      return [];
    }
  });
  const [phase, setPhase] = useState<'review' | 'done'>('review');
  const [error, setError] = useState<string | null>(null);
  const [historyIds, setHistoryIds] = useState<string[]>([]);
  const [undone, setUndone] = useState(false);

  const items = lines.map((l) => ({
    action: 'consumed' as const,
    name: l.name,
    quantity: Number(l.quantity.replace(',', '.')),
    unit: l.unit,
  }));
  const problems = useMemo(() => {
    try {
      return previewItems(db, items);
    } catch {
      return items.map(() => 'invalid' as const);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines]);
  const blocked = lines.length === 0 || problems.some(Boolean);

  const rescale = (value: string) => {
    setServings(value);
    const n = Number(value.replace(',', '.'));
    if (!recipe || !(n > 0)) return;
    try {
      setLines(
        planCook(matchRecipe(recipe, loadStock(db)), n).map((l, i) => ({
          lineId: i,
          name: l.name,
          quantity: String(l.quantity).replace('.', ','),
          unit: l.unit,
          needsAmount: l.needsAmount,
        })),
      );
    } catch {
      setError(t.recipes.saveError);
    }
  };

  const update = (lineId: number, patch: Partial<Line>) =>
    setLines((ls) =>
      ls.map((l) =>
        l.lineId === lineId
          ? { ...l, ...patch, needsAmount: patch.quantity || patch.unit ? false : l.needsAmount }
          : l,
      ),
    );

  const confirm = () => {
    if (!recipe) return;
    try {
      const n = Number(servings.replace(',', '.'));
      const result = cookRecipe(
        db,
        recipe,
        n > 0 ? Math.round(n) : recipe.servings,
        items,
        toDateString(new Date()),
      );
      setHistoryIds(result.historyIds);
      setError(null);
      setPhase('done');
      void rescheduleExpiryNotifications();
    } catch (e) {
      setError(e instanceof ApplyError ? t.recipes.problems[e.problem] : t.recipes.saveError);
    }
  };

  const undo = () => {
    try {
      undoMany(db, historyIds);
      setUndone(true);
      void rescheduleExpiryNotifications();
    } catch {
      setError(t.recipes.saveError);
    }
  };

  const field = [
    styles.input,
    { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement },
  ];

  if (!recipe) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText type="subtitle">{t.recipes.notFound}</ThemedText>
        <ActionButton label={t.recipes.close} onPress={() => router.back()} />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ThemedText type="title" accessibilityRole="header">
            {recipe.name}
          </ThemedText>

          {phase === 'review' ? (
            <View style={styles.block}>
              <ThemedText themeColor="textSecondary">{t.recipes.cookBody}</ThemedText>
              <ThemedText type="smallBold">{t.recipes.servingsLabel}</ThemedText>
              <TextInput
                value={servings}
                onChangeText={rescale}
                keyboardType="number-pad"
                accessibilityLabel={t.recipes.servingsLabel}
                style={field}
              />
              {lines.length === 0 ? (
                <ThemedText accessibilityRole="alert">⚠ {t.recipes.nothingToUse}</ThemedText>
              ) : null}
              {lines.map((l, i) => (
                <ThemedView key={l.lineId} type="backgroundElement" style={styles.card}>
                  <ThemedText type="smallBold">{l.name}</ThemedText>
                  <TextInput
                    value={l.quantity}
                    onChangeText={(v) => update(l.lineId, { quantity: v })}
                    keyboardType="decimal-pad"
                    accessibilityLabel={`${t.inventory.add}: ${l.name}`}
                    style={field}
                  />
                  <View style={styles.chips}>
                    {UNITS.map((u) => (
                      <Chip
                        key={u}
                        label={t.units[u]}
                        selected={l.unit === u}
                        onPress={() => update(l.lineId, { unit: u })}
                      />
                    ))}
                  </View>
                  {l.needsAmount ? (
                    <ThemedText type="small" themeColor="textSecondary">
                      {t.recipes.needsAmount}
                    </ThemedText>
                  ) : null}
                  {problems[i] ? (
                    <ThemedText accessibilityRole="alert">
                      ⚠ {t.recipes.problems[problems[i] as 'invalid']}
                    </ThemedText>
                  ) : null}
                </ThemedView>
              ))}
              {error ? <ThemedText accessibilityRole="alert">⚠ {error}</ThemedText> : null}
              <View style={styles.buttons}>
                <ActionButton label={t.recipes.cancel} onPress={() => router.back()} />
                <ActionButton
                  label={t.recipes.confirm}
                  variant="primary"
                  disabled={blocked}
                  onPress={confirm}
                />
              </View>
            </View>
          ) : (
            <View style={styles.block} accessibilityLiveRegion="polite">
              <ThemedText type="subtitle">
                {undone ? t.recipes.undone : `✓ ${t.recipes.done}`}
              </ThemedText>
              {error ? <ThemedText accessibilityRole="alert">⚠ {error}</ThemedText> : null}
              <View style={styles.buttons}>
                {!undone ? <ActionButton label={t.recipes.undo} onPress={undo} /> : null}
                <ActionButton
                  label={t.recipes.close}
                  variant="primary"
                  onPress={() => router.back()}
                />
              </View>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  content: { padding: Spacing.four, gap: Spacing.three },
  block: { gap: Spacing.three },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.two, flexWrap: 'wrap' },
  input: {
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
});
