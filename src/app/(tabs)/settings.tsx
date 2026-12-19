import { useState } from 'react';
import { Alert, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { BackupError, exportBackupJson, importBackup, parseBackup } from '@/db/repositories/backup';
import { getAdvanceDays, setAdvanceDays } from '@/db/repositories/settings';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { ensurePermission, rescheduleExpiryNotifications } from '@/notifications';
import { BottomTabInset, MaxContentWidth, MIN_TOUCH_TARGET, Spacing } from '@/theme';

const OPTIONS = [1, 2, 3] as const;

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
          <ThemedText type="title" accessibilityRole="header">
            {t.settings.title}
          </ThemedText>

          <View style={styles.section}>
            <ThemedText type="subtitle" accessibilityRole="header">
              {t.settings.advanceTitle}
            </ThemedText>
            <ThemedText themeColor="textSecondary">{t.settings.advanceBody}</ThemedText>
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
            {error ? (
              <ThemedText accessibilityRole="alert">⚠ {t.settings.saveError}</ThemedText>
            ) : null}
            {denied ? (
              <ThemedText accessibilityRole="alert">⚠ {t.settings.permissionDenied}</ThemedText>
            ) : null}
          </View>

          <View style={styles.section}>
            <ThemedText type="subtitle" accessibilityRole="header">
              {t.settings.backupTitle}
            </ThemedText>
            <ThemedText themeColor="textSecondary">{t.settings.backupBody}</ThemedText>
            <ActionButton label={t.settings.export} onPress={() => void exportData()} />
            <ThemedText type="smallBold">{t.settings.importTitle}</ThemedText>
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
                  backgroundColor: theme.backgroundElement,
                },
              ]}
            />
            <ActionButton
              label={t.settings.importAction}
              disabled={!backupText.trim()}
              onPress={startImport}
            />
            {backupMessage ? (
              <ThemedText accessibilityRole={backupMessage.isError ? 'alert' : undefined}>
                {backupMessage.isError ? '⚠ ' : '✓ '}
                {backupMessage.text}
              </ThemedText>
            ) : null}
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingBottom: BottomTabInset },
  content: { padding: Spacing.four, gap: Spacing.four },
  section: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  input: {
    minHeight: MIN_TOUCH_TARGET * 2,
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    fontSize: 14,
    textAlignVertical: 'top',
  },
});
