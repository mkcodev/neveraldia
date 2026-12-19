import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { getAdvanceDays, setAdvanceDays } from '@/db/repositories/settings';
import { t } from '@/i18n/es';
import { ensurePermission, rescheduleExpiryNotifications } from '@/notifications';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/theme';

const OPTIONS = [1, 2, 3] as const;

export default function SettingsScreen() {
  const [days, setDays] = useState(() => getAdvanceDays(db));
  const [error, setError] = useState(false);
  const [denied, setDenied] = useState(false);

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

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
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
});
