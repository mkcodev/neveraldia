import { useState, type ReactNode } from 'react';
import { Alert, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { Chip } from '@/components/chip';
import { Icon, type IconName } from '@/components/icon';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { BackupError, exportBackupJson, importBackup, parseBackup } from '@/db/repositories/backup';
import { getAdvanceDays, setAdvanceDays } from '@/db/repositories/settings';
import { usePalette, useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { listsUi } from '@/i18n/es-lists';
import { ensurePermission, rescheduleExpiryNotifications } from '@/notifications';
import {
  BottomTabInset,
  MaxContentWidth,
  MIN_TOUCH_TARGET,
  Radius,
  Spacing,
  Typography,
} from '@/theme';

const OPTIONS = [1, 2, 3] as const;

type Tone = 'error' | 'warning' | 'success';
const TONES: Record<Tone, { palette: 'expired' | 'soon' | 'ok'; icon: IconName }> = {
  error: { palette: 'expired', icon: 'alert' },
  warning: { palette: 'soon', icon: 'alert' },
  success: { palette: 'ok', icon: 'check' },
};

/** Inline notice with icon and text, so its meaning never relies on colour alone. */
function Notice({ tone, message }: { tone: Tone; message: string }) {
  const { palette, icon } = TONES[tone];
  const colors = usePalette().expiry[palette];
  return (
    <View
      accessibilityRole={tone === 'success' ? undefined : 'alert'}
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: colors.bg }]}>
      <Icon name={icon} size={20} color={colors.fg} />
      <ThemedText type="callout" style={[styles.flex, { color: colors.fg }]}>
        {message}
      </ThemedText>
    </View>
  );
}

/** Uppercase group label above a settings card, plus the card itself. */
function Section({
  label,
  icon,
  children,
}: {
  label: string;
  icon: IconName;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View>
      <View style={styles.sectionLabel}>
        <View style={[styles.badge, { backgroundColor: theme.tabActive }]}>
          <Icon name={icon} size={15} color={theme.tabActiveText} />
        </View>
        <ThemedText type="overline" themeColor="textSecondary" accessibilityRole="header">
          {label}
        </ThemedText>
      </View>
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        {children}
      </View>
    </View>
  );
}

export default function SettingsScreen() {
  const theme = useTheme();
  const [days, setDays] = useState(() => getAdvanceDays(db));
  const [error, setError] = useState(false);
  const [denied, setDenied] = useState(false);
  const [backupText, setBackupText] = useState('');
  const [backupMessage, setBackupMessage] = useState<{ text: string; isError: boolean } | null>(
    null,
  );

  const choose = async (value: number) => {
    try {
      setAdvanceDays(db, value);
      setDays(value);
      setError(false);
      setDenied(!(await ensurePermission()));
      await rescheduleExpiryNotifications();
    } catch {
      setError(true);
    }
  };

  const exportData = async () => {
    try {
      await Share.share({ message: exportBackupJson(db) });
      setBackupMessage(null);
    } catch {
      setBackupMessage({ text: t.settings.exportError, isError: true });
    }
  };

  const failMessage = (e: unknown) =>
    e instanceof BackupError ? t.settings.importErrors[e.kind] : t.settings.importErrors.unknown;

  const startImport = () => {
    try {
      parseBackup(backupText);
    } catch (e) {
      setBackupMessage({ text: failMessage(e), isError: true });
      return;
    }
    Alert.alert(t.settings.importConfirmTitle, t.settings.importConfirmBody, [
      { text: t.settings.importCancel, style: 'cancel' },
      {
        text: t.settings.importConfirm,
        style: 'destructive',
        onPress: () => {
          try {
            const { rows } = importBackup(db, backupText);
            setDays(getAdvanceDays(db));
            setBackupText('');
            setBackupMessage({ text: t.settings.importDone(rows), isError: false });
            void rescheduleExpiryNotifications();
          } catch (e) {
            setBackupMessage({ text: failMessage(e), isError: true });
          }
        },
      },
    ]);
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ScreenHeader title={t.settings.title} />

          <View style={styles.body}>
            <Section label={listsUi.settings.notificationsSection} icon="clock">
              <ThemedText type="section" accessibilityRole="header">
                {t.settings.advanceTitle}
              </ThemedText>
              <ThemedText type="callout" themeColor="textSecondary" style={styles.regular}>
                {t.settings.advanceBody}
              </ThemedText>
              <View style={styles.chips}>
                {OPTIONS.map((o) => (
                  <Chip
                    key={o}
                    label={t.settings.advanceOption(o)}
                    selected={days === o}
                    onPress={() => void choose(o)}
                  />
                ))}
              </View>
              {error ? <Notice tone="error" message={t.settings.saveError} /> : null}
              {denied ? <Notice tone="warning" message={t.settings.permissionDenied} /> : null}
            </Section>

            <Section label={listsUi.settings.backupSection} icon="jar">
              <ThemedText type="section" accessibilityRole="header">
                {t.settings.backupTitle}
              </ThemedText>
              <ThemedText type="callout" themeColor="textSecondary" style={styles.regular}>
                {t.settings.backupBody}
              </ThemedText>
              <ActionButton
                label={t.settings.export}
                variant="primary"
                onPress={() => void exportData()}
              />

              <View style={[styles.divider, { backgroundColor: theme.border }]} />

              <ThemedText type="section" accessibilityRole="header">
                {t.settings.importTitle}
              </ThemedText>
              <TextInput
                value={backupText}
                onChangeText={setBackupText}
                placeholder={t.settings.importPlaceholder}
                placeholderTextColor={theme.textSecondary}
                accessibilityLabel={t.settings.importLabel}
                multiline
                autoCorrect={false}
                autoCapitalize="none"
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    borderColor: theme.border,
                    backgroundColor: theme.background,
                  },
                ]}
              />
              <ActionButton
                label={t.settings.importAction}
                disabled={!backupText.trim()}
                onPress={startImport}
              />
              {backupMessage ? (
                <Notice
                  tone={backupMessage.isError ? 'error' : 'success'}
                  message={backupMessage.text}
                />
              ) : null}
            </Section>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingBottom: BottomTabInset },
  content: { paddingBottom: Spacing.four },
  body: { paddingHorizontal: Spacing.three, gap: Spacing.two },
  flex: { flex: 1 },
  regular: { fontWeight: '500' },
  sectionLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.one + Spacing.half,
    paddingHorizontal: Spacing.one,
  },
  badge: {
    width: 24,
    height: 24,
    borderRadius: Radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.twoHalf,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  divider: { height: StyleSheet.hairlineWidth * 2, marginVertical: Spacing.one },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.twoHalf,
    borderRadius: Radius.md,
  },
  input: {
    minHeight: MIN_TOUCH_TARGET * 2,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.twoHalf,
    fontSize: Typography.callout.fontSize,
    textAlignVertical: 'top',
  },
});
