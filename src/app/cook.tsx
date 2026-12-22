import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { Chip } from '@/components/chip';
import { Icon, type IconName } from '@/components/icon';
import { ScreenHeader } from '@/components/screen-header';
import { StatusMessage } from '@/components/status-message';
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
import { usePalette, useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { toDateString } from '@/lib/dates';
import { rescheduleExpiryNotifications } from '@/notifications';
import {
  MaxContentWidth,
  MIN_TOUCH_TARGET,
  Radius,
  Spacing,
  Typography,
  tabularNums,
} from '@/theme';

type Line = { lineId: number; name: string; quantity: string; unit: Unit; needsAmount: boolean };

export default function CookScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { expiry } = usePalette();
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

  const field = (invalid?: boolean) => [
    styles.input,
    {
      color: theme.text,
      backgroundColor: theme.surface,
      borderColor: invalid ? expiry.expired.fg : theme.border,
      borderWidth: invalid ? 2 : 1,
    },
  ];

  const close = () => router.back();

  if (!recipe) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <ScreenHeader
            title={t.recipes.cookTitle}
            action={{ icon: 'close', accessibilityLabel: t.recipes.close, onPress: close }}
          />
          <View style={styles.center}>
            <StatusMessage
              kind="error"
              icon="utensils"
              heading={t.recipes.notFound}
              action={{ label: t.recipes.close, onPress: close }}
            />
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScreenHeader
          title={recipe.name}
          subtitle={t.recipes.cookTitle}
          action={{ icon: 'close', accessibilityLabel: t.recipes.close, onPress: close }}
        />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {phase === 'review' ? (
            <View style={styles.block}>
              <ThemedText type="callout" themeColor="textSecondary" style={styles.body}>
                {t.recipes.cookBody}
              </ThemedText>
              <View style={styles.servings}>
                <ThemedText type="callout" style={[styles.label, styles.flex]}>
                  {t.recipes.servingsLabel}
                </ThemedText>
                <TextInput
                  value={servings}
                  onChangeText={rescale}
                  keyboardType="number-pad"
                  accessibilityLabel={t.recipes.servingsLabel}
                  style={[...field(), styles.servingsInput, tabularNums]}
                />
              </View>
              {lines.length === 0 ? <Notice tone="warning" body={t.recipes.nothingToUse} /> : null}
              {lines.map((l, i) => (
                <View
                  key={l.lineId}
                  style={[
                    styles.card,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}>
                  <View style={styles.lineHead}>
                    <ThemedText type="body" style={styles.flex}>
                      {l.name}
                    </ThemedText>
                    <TextInput
                      value={l.quantity}
                      onChangeText={(v) => update(l.lineId, { quantity: v })}
                      keyboardType="decimal-pad"
                      accessibilityLabel={`${t.inventory.add}: ${l.name}`}
                      style={[...field(!!problems[i]), styles.quantityInput, tabularNums]}
                    />
                  </View>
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
                  {l.needsAmount ? <Notice tone="info" body={t.recipes.needsAmount} /> : null}
                  {problems[i] ? (
                    <Notice tone="error" body={t.recipes.problems[problems[i] as 'invalid']} />
                  ) : null}
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.block} accessibilityLiveRegion="polite">
              {undone ? (
                <Notice tone="info" icon="undo" title={t.recipes.undone} />
              ) : (
                <Notice tone="success" icon="check" title={t.recipes.done} />
              )}
            </View>
          )}
        </ScrollView>

        <View
          style={[styles.footer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {error ? <Notice tone="error" body={error} /> : null}
          <View style={styles.actions}>
            {phase === 'review' ? (
              <>
                <ActionButton label={t.recipes.cancel} onPress={close} style={styles.grow} />
                <ActionButton
                  label={t.recipes.confirm}
                  variant="primary"
                  icon="check"
                  disabled={blocked}
                  onPress={confirm}
                  style={styles.growMore}
                />
              </>
            ) : (
              <>
                {!undone ? (
                  <ActionButton
                    label={t.recipes.undo}
                    icon="undo"
                    onPress={undo}
                    style={styles.grow}
                  />
                ) : null}
                <ActionButton
                  label={t.recipes.close}
                  variant="primary"
                  onPress={close}
                  style={styles.growMore}
                />
              </>
            )}
          </View>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

type Tone = 'error' | 'warning' | 'success' | 'info';
const TONE_ICONS: Record<Tone, IconName> = {
  error: 'alert',
  warning: 'alert',
  success: 'check',
  info: 'alert',
};

/** Inline message: icon + text (never colour alone); errors and warnings are announced. */
function Notice({
  tone,
  title,
  body,
  icon,
}: {
  tone: Tone;
  title?: string;
  body?: ReactNode;
  icon?: IconName;
}) {
  const theme = useTheme();
  const { expiry } = usePalette();
  const colors =
    tone === 'error'
      ? expiry.expired
      : tone === 'warning'
        ? expiry.soon
        : tone === 'success'
          ? expiry.ok
          : { bg: theme.surfaceMuted, fg: theme.text };
  const announce = tone === 'error' || tone === 'warning';
  return (
    <View
      accessibilityRole={announce ? 'alert' : undefined}
      style={[styles.notice, { backgroundColor: colors.bg }]}>
      <Icon name={icon ?? TONE_ICONS[tone]} size={20} color={colors.fg} />
      <View style={styles.flex}>
        {title ? (
          <ThemedText type="callout" style={[styles.label, { color: colors.fg }]}>
            {title}
          </ThemedText>
        ) : null}
        {body ? (
          <ThemedText type="callout" style={[styles.body, { color: colors.fg }]}>
            {body}
          </ThemedText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
  center: { flex: 1, justifyContent: 'center' },
  content: {
    paddingHorizontal: Spacing.threeHalf,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  block: { gap: Spacing.three },
  label: { fontWeight: '700' },
  body: { fontWeight: '500' },
  flex: { flex: 1 },
  servings: { flexDirection: 'row', alignItems: 'center', gap: Spacing.twoHalf },
  servingsInput: { width: 96, textAlign: 'center' },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.twoHalf,
    gap: Spacing.twoHalf,
  },
  lineHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.twoHalf },
  quantityInput: { width: 104, textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  input: {
    minHeight: 48,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.twoHalf + Spacing.half,
    ...Typography.body,
    fontWeight: '500',
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: Spacing.two + Spacing.half,
    paddingHorizontal: Spacing.twoHalf + Spacing.half,
    borderRadius: Radius.md,
  },
  actions: { flexDirection: 'row', gap: Spacing.two },
  footer: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.threeHalf,
    paddingVertical: Spacing.twoHalf,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
  },
  grow: { flexGrow: 1, flexBasis: 'auto' },
  growMore: { flexGrow: 2, flexBasis: 'auto' },
});
