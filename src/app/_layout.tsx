import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { ActivityIndicator, useColorScheme } from 'react-native';

import migrations from '../../drizzle/migrations';

import AppTabs from '@/components/app-tabs';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { t } from '@/i18n/es';
import { Spacing } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const { success, error } = useMigrations(db, migrations);

  useEffect(() => {
    if (success || error) {
      SplashScreen.hideAsync();
    }
  }, [success, error]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      {error ? (
        <ThemedView style={styles.center}>
          <ThemedText type="subtitle" accessibilityRole="header">
            {t.db.errorTitle}
          </ThemedText>
          <ThemedText themeColor="textSecondary">{t.db.errorBody}</ThemedText>
        </ThemedView>
      ) : success ? (
        <AppTabs />
      ) : (
        <ThemedView style={styles.center}>
          <ActivityIndicator accessibilityLabel={t.db.loading} />
        </ThemedView>
      )}
    </ThemeProvider>
  );
}

const styles = {
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
} as const;
