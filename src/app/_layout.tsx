import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, useColorScheme } from 'react-native';

import migrations from '../../drizzle/migrations';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { seedProducts } from '@/db/repositories/seed';
import { t } from '@/i18n/es';
import { configureNotifications, rescheduleExpiryNotifications } from '@/notifications';
import { Spacing } from '@/theme';

SplashScreen.preventAutoHideAsync();
configureNotifications();

/** Seeds the catalogue once (lazy initial state) before rendering the app. */
function SeededApp({ onSettled }: { onSettled: (ok: boolean) => void }) {
  const [ok] = useState(() => {
    try {
      seedProducts(db);
      return true;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    onSettled(ok);
    if (ok) void rescheduleExpiryNotifications();
  }, [ok, onSettled]);

  if (!ok) return <ErrorView />;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="add" options={{ presentation: 'modal' }} />
      <Stack.Screen name="scan" options={{ presentation: 'modal' }} />
      <Stack.Screen name="quick" options={{ presentation: 'modal' }} />
      <Stack.Screen name="cook" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

function ErrorView() {
  return (
    <ThemedView style={styles.center}>
      <ThemedText type="subtitle" accessibilityRole="header">
        {t.db.errorTitle}
      </ThemedText>
      <ThemedText themeColor="textSecondary">{t.db.errorBody}</ThemedText>
    </ThemedView>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const { success, error } = useMigrations(db, migrations);

  const hideSplash = useCallback(() => {
    SplashScreen.hideAsync();
  }, []);

  useEffect(() => {
    if (error) hideSplash();
  }, [error, hideSplash]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      {error ? (
        <ErrorView />
      ) : success ? (
        <SeededApp onSettled={hideSplash} />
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
