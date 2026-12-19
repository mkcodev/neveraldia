import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { Chip } from '@/components/chip';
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
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { toDateString } from '@/lib/dates';
import { parseText } from '@/lib/parser';
import { rescheduleExpiryNotifications } from '@/notifications';
import { MaxContentWidth, MIN_TOUCH_TARGET, Spacing } from '@/theme';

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

  const field = [
    styles.input,
    { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement },
  ];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ThemedText type="title" accessibilityRole="header">
            {t.quick.title}
          </ThemedText>

          {phase === 'input' ? (
            <View style={styles.block}>
              <ThemedText type="smallBold">{t.quick.prompt}</ThemedText>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={t.quick.placeholder}
                placeholderTextColor={theme.textSecondary}
                accessibilityLabel={t.quick.prompt}
                multiline
                style={[...field, styles.multiline]}
              />
              {error ? (
                <View accessibilityRole="alert">
                  <ThemedText type="smallBold">⚠ {t.quick.unknownTitle}</ThemedText>
                  <ThemedText themeColor="textSecondary">{error}</ThemedText>
                </View>
              ) : null}
              {aiOffer ? (
                <View style={styles.block}>
                  <ThemedText type="small" themeColor="textSecondary">
                    {t.quick.ai.privacy}
                  </ThemedText>
                  <ActionButton
                    label={aiBusy ? t.quick.ai.working : t.quick.ai.offer}
                    disabled={aiBusy}
                    onPress={() => void askAi()}
                  />
                </View>
              ) : null}
              <View style={styles.buttons}>
                <ActionButton label={t.quick.close} onPress={() => router.back()} />
                <ActionButton
                  label={t.quick.understand}
                  variant="primary"
                  disabled={!text.trim()}
                  onPress={understand}
                />
              </View>
            </View>
          ) : null}

          {phase === 'review' ? (
            <View style={styles.block}>
              <ThemedText type="subtitle" accessibilityRole="header">
                {t.quick.reviewTitle}
              </ThemedText>
              <ThemedText themeColor="textSecondary">{t.quick.reviewBody}</ThemedText>
              {note ? <ThemedText accessibilityRole="alert">⚠ {note}</ThemedText> : null}
              {rows.map((r, i) => {
                const problem = problems[i];
                return (
                  <ThemedView key={r.rowId} type="backgroundElement" style={styles.card}>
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
                    <TextInput
                      value={r.name}
                      onChangeText={(v) => update(r.rowId, { name: v })}
                      accessibilityLabel={t.quick.name}
                      style={field}
                    />
                    <TextInput
                      value={r.quantity}
                      onChangeText={(v) => update(r.rowId, { quantity: v })}
                      keyboardType="decimal-pad"
                      accessibilityLabel={t.quick.quantity}
                      style={field}
                    />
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
                    {r.assumed ? (
                      <ThemedText type="small" themeColor="textSecondary">
                        {t.quick.assumed}
                      </ThemedText>
                    ) : null}
                    {problem ? (
                      <ThemedText accessibilityRole="alert">
                        ⚠ {t.quick.problems[problem]}
                      </ThemedText>
                    ) : null}
                    <ActionButton
                      label={t.quick.remove}
                      accessibilityLabel={t.quick.removeItem(r.name)}
                      onPress={() => setRows((rs) => rs.filter((x) => x.rowId !== r.rowId))}
                    />
                  </ThemedView>
                );
              })}
              {error ? <ThemedText accessibilityRole="alert">⚠ {error}</ThemedText> : null}
              {aiOffer ? (
                <View style={styles.block}>
                  <ThemedText type="small" themeColor="textSecondary">
                    {t.quick.ai.privacy}
                  </ThemedText>
                  <ActionButton
                    label={aiBusy ? t.quick.ai.working : t.quick.ai.offer}
                    disabled={aiBusy}
                    onPress={() => void askAi()}
                  />
                </View>
              ) : null}
              <View style={styles.buttons}>
                <ActionButton label={t.quick.back} onPress={() => setPhase('input')} />
                <ActionButton
                  label={t.quick.confirm}
                  variant="primary"
                  disabled={blocked}
                  onPress={confirm}
                />
              </View>
            </View>
          ) : null}

          {phase === 'done' ? (
            <View style={styles.block} accessibilityLiveRegion="polite">
              <ThemedText type="subtitle">
                {undone ? t.quick.undone : `✓ ${t.quick.done}`}
              </ThemedText>
              {error ? <ThemedText accessibilityRole="alert">⚠ {error}</ThemedText> : null}
              <View style={styles.buttons}>
                {!undone ? <ActionButton label={t.quick.undo} onPress={undo} /> : null}
                <ActionButton
                  label={t.quick.close}
                  variant="primary"
                  onPress={() => router.back()}
                />
              </View>
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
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
  multiline: { minHeight: 120, paddingTop: Spacing.two, textAlignVertical: 'top' },
});
