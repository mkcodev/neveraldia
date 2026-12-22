import { useRouter } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, View } from 'react-native';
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
import {
  applyItems,
  previewItems,
  type QuickAction,
  type QuickItem,
} from '@/db/repositories/quick';
import { parseWithAi } from '@/db/repositories/ai';
import { undoMany } from '@/db/repositories/stock';
import { usePalette, useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { toDateString } from '@/lib/dates';
import { parseText } from '@/lib/parser';
import { rescheduleExpiryNotifications } from '@/notifications';
import {
  MaxContentWidth,
  MIN_TOUCH_TARGET,
  Radius,
  Spacing,
  Typography,
  tabularNums,
} from '@/theme';

type Row = {
  rowId: number;
  action: QuickAction;
  name: string;
  quantity: string;
  unit: Unit;
  assumed: boolean;
};

const ACTIONS: QuickAction[] = ['added', 'consumed', 'frozen', 'thrown'];
type Phase = 'input' | 'review' | 'done';

function toQuickItems(rows: Row[]): QuickItem[] {
  return rows.map((r) => ({
    action: r.action,
    name: r.name.trim().toLowerCase(),
    quantity: Number(r.quantity.replace(',', '.')),
    unit: r.unit,
  }));
}

export default function QuickScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { expiry } = usePalette();
  const [phase, setPhase] = useState<Phase>('input');
  const [text, setText] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historyIds, setHistoryIds] = useState<string[]>([]);
  const [undone, setUndone] = useState(false);
  const [aiOffer, setAiOffer] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  const problems = useMemo(() => {
    if (phase !== 'review') return [];
    try {
      return previewItems(db, toQuickItems(rows));
    } catch {
      return rows.map(() => 'invalid' as const);
    }
  }, [phase, rows]);
  const blocked = rows.length === 0 || problems.some(Boolean);

  const understand = () => {
    const result = parseText(text);
    setAiOffer(result.status !== 'ok');
    if (result.status === 'unknown') {
      setNote(null);
      setError(t.quick.unknownBody);
      return;
    }
    setError(null);
    setNote(result.unrecognized.length ? t.quick.unrecognized(result.unrecognized) : null);
    setRows(
      result.items.map((it, i) => ({
        rowId: i,
        action: it.action,
        name: it.name,
        quantity: String(it.quantity).replace('.', ','),
        unit: it.unit,
        assumed: it.quantityAssumed,
      })),
    );
    setPhase('review');
  };

  const askAi = async () => {
    setAiBusy(true);
    setError(null);
    const outcome = await parseWithAi(db, text, { baseUrl: process.env.EXPO_PUBLIC_API_URL });
    setAiBusy(false);
    if (outcome.kind === 'error') {
      setError(t.quick.ai.errors[outcome.reason]);
      return;
    }
    if (outcome.items.length === 0) {
      setError(t.quick.ai.nothing);
      return;
    }
    setRows(
      outcome.items.map((it, i) => ({
        rowId: i,
        action: it.action,
        name: it.name,
        quantity: String(it.quantity).replace('.', ','),
        unit: it.unit,
        assumed: false,
      })),
    );
    setNote(t.quick.ai.fromAi);
    setAiOffer(false);
    setPhase('review');
  };

  const update = (rowId: number, patch: Partial<Row>) =>
    setRows((rs) =>
      rs.map((r) =>
        r.rowId === rowId ? { ...r, ...patch, assumed: patch.quantity ? false : r.assumed } : r,
      ),
    );

  const confirm = () => {
    try {
      const result = applyItems(db, toQuickItems(rows), toDateString(new Date()));
      setHistoryIds(result.historyIds);
      setError(null);
      setPhase('done');
      void rescheduleExpiryNotifications();
    } catch {
      setError(t.quick.applyError);
    }
  };

  const undo = () => {
    try {
      undoMany(db, historyIds);
      setUndone(true);
      void rescheduleExpiryNotifications();
    } catch {
      setError(t.quick.applyError);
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

  const aiBlock = aiOffer ? (
    <View style={[styles.aiCard, { backgroundColor: theme.surfaceMuted }]}>
      <View style={styles.noticeRow}>
        <Icon name="sparkles" size={20} color={theme.text} />
        <ThemedText type="meta" style={styles.flex}>
          {t.quick.ai.privacy}
        </ThemedText>
      </View>
      {aiBusy ? (
        <View style={styles.busy} accessibilityLiveRegion="polite">
          <ActivityIndicator color={theme.primary} accessibilityElementsHidden />
          <ThemedText type="callout">{t.quick.ai.working}</ThemedText>
        </View>
      ) : (
        <ActionButton
          label={t.quick.ai.offer}
          icon="sparkles"
          variant="primary"
          onPress={() => void askAi()}
        />
      )}
    </View>
  ) : null;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScreenHeader
          title={t.quick.title}
          action={{
            icon: 'close',
            accessibilityLabel: t.quick.close,
            onPress: () => router.back(),
          }}
        />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {phase === 'input' ? (
            <View style={styles.block}>
              <ThemedText type="callout" style={styles.label}>
                {t.quick.prompt}
              </ThemedText>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={t.quick.placeholder}
                placeholderTextColor={theme.textSecondary}
                accessibilityLabel={t.quick.prompt}
                multiline
                style={[...field(), styles.multiline]}
              />
              {error ? <Notice tone="warning" title={t.quick.unknownTitle} body={error} /> : null}
              {aiBlock}
            </View>
          ) : null}

          {phase === 'review' ? (
            <View style={styles.block}>
              <View style={styles.intro}>
                <ThemedText type="heading" accessibilityRole="header">
                  {t.quick.reviewTitle}
                </ThemedText>
                <ThemedText type="callout" themeColor="textSecondary" style={styles.body}>
                  {t.quick.reviewBody}
                </ThemedText>
              </View>
              {note ? <Notice tone="warning" body={note} /> : null}
              {rows.length === 0 ? (
                <StatusMessage icon="pen" heading={t.quick.emptyTitle} body={t.quick.emptyBody} />
              ) : null}
              {rows.map((r, i) => {
                const problem = problems[i];
                return (
                  <View
                    key={r.rowId}
                    style={[
                      styles.card,
                      { backgroundColor: theme.surface, borderColor: theme.border },
                    ]}>
                    <View style={styles.chips}>
                      {ACTIONS.map((a) => (
                        <Chip
                          key={a}
                          label={t.quick.actions[a]}
                          selected={r.action === a}
                          onPress={() => update(r.rowId, { action: a })}
                        />
                      ))}
                    </View>
                    <View style={styles.row}>
                      <View style={styles.nameField}>
                        <ThemedText type="meta" themeColor="textSecondary">
                          {t.quick.name}
                        </ThemedText>
                        <TextInput
                          value={r.name}
                          onChangeText={(v) => update(r.rowId, { name: v })}
                          accessibilityLabel={t.quick.name}
                          style={field(!!problem)}
                        />
                      </View>
                      <View style={styles.quantityField}>
                        <ThemedText type="meta" themeColor="textSecondary">
                          {t.quick.quantity}
                        </ThemedText>
                        <TextInput
                          value={r.quantity}
                          onChangeText={(v) => update(r.rowId, { quantity: v })}
                          keyboardType="decimal-pad"
                          accessibilityLabel={t.quick.quantity}
                          style={[...field(!!problem), tabularNums]}
                        />
                      </View>
                    </View>
                    <View style={styles.chips}>
                      {UNITS.map((u) => (
                        <Chip
                          key={u}
                          label={t.units[u]}
                          selected={r.unit === u}
                          onPress={() => update(r.rowId, { unit: u })}
                        />
                      ))}
                    </View>
                    {r.assumed ? <Notice tone="info" body={t.quick.assumed} /> : null}
                    {problem ? <Notice tone="error" body={t.quick.problems[problem]} /> : null}
                    <ActionButton
                      label={t.quick.remove}
                      accessibilityLabel={t.quick.removeItem(r.name)}
                      icon="trash"
                      size="sm"
                      onPress={() => setRows((rs) => rs.filter((x) => x.rowId !== r.rowId))}
                      style={styles.remove}
                    />
                  </View>
                );
              })}
              {aiBlock}
            </View>
          ) : null}

          {phase === 'done' ? (
            <View style={styles.block} accessibilityLiveRegion="polite">
              {undone ? (
                <Notice tone="info" icon="undo" title={t.quick.undone} />
              ) : (
                <Notice tone="success" icon="check" title={t.quick.done} />
              )}
            </View>
          ) : null}
        </ScrollView>

        <View
          style={[styles.footer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {phase !== 'input' && error ? <Notice tone="error" body={error} /> : null}
          <View style={styles.actions}>
            {phase === 'input' ? (
              <>
                <ActionButton
                  label={t.quick.close}
                  onPress={() => router.back()}
                  style={styles.grow}
                />
                <ActionButton
                  label={t.quick.understand}
                  variant="primary"
                  icon="check"
                  disabled={!text.trim()}
                  onPress={understand}
                  style={styles.growMore}
                />
              </>
            ) : null}
            {phase === 'review' ? (
              <>
                <ActionButton
                  label={t.quick.back}
                  icon="chevronLeft"
                  onPress={() => setPhase('input')}
                  style={styles.grow}
                />
                <ActionButton
                  label={t.quick.confirm}
                  variant="primary"
                  icon="check"
                  disabled={blocked}
                  onPress={confirm}
                  style={styles.growMore}
                />
              </>
            ) : null}
            {phase === 'done' ? (
              <>
                {!undone ? (
                  <ActionButton
                    label={t.quick.undo}
                    icon="undo"
                    onPress={undo}
                    style={styles.grow}
                  />
                ) : null}
                <ActionButton
                  label={t.quick.close}
                  variant="primary"
                  onPress={() => router.back()}
                  style={styles.growMore}
                />
              </>
            ) : null}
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
  content: {
    paddingHorizontal: Spacing.threeHalf,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  block: { gap: Spacing.three },
  intro: { gap: Spacing.one },
  label: { fontWeight: '700' },
  body: { fontWeight: '500' },
  flex: { flex: 1 },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.twoHalf,
    gap: Spacing.twoHalf,
  },
  row: { flexDirection: 'row', gap: Spacing.two },
  nameField: { flex: 2, gap: Spacing.one },
  quantityField: { flex: 1, gap: Spacing.one },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  remove: { alignSelf: 'flex-end' },
  input: {
    minHeight: 48,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.twoHalf + Spacing.half,
    ...Typography.body,
    fontWeight: '500',
  },
  multiline: {
    minHeight: 120,
    paddingTop: Spacing.twoHalf,
    paddingBottom: Spacing.twoHalf,
    textAlignVertical: 'top',
  },
  aiCard: { borderRadius: Radius.lg, padding: Spacing.twoHalf, gap: Spacing.twoHalf },
  noticeRow: { flexDirection: 'row', gap: Spacing.twoHalf },
  busy: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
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
  grow: { flex: 1 },
  growMore: { flex: 1.3 },
});
