import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import migrations from '../../drizzle/migrations';

import { StatusMessage } from '@/components/status-message';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { seedProducts } from '@/db/repositories/seed';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { configureNotifications, rescheduleExpiryNotifications } from '@/notifications';
import { Colors } from '@/theme';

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

  const theme = useTheme();
  if (!ok) return <ErrorView />;
  const modal = {
    presentation: 'modal',
    // Modals paint the screen background before their content mounts (no white flash in dark).
    contentStyle: { backgroundColor: theme.background },
  } as const;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="add" options={modal} />
      <Stack.Screen name="scan" options={modal} />
      <Stack.Screen name="quick" options={modal} />
      <Stack.Screen name="cook" options={modal} />
    </Stack>
  );
}

function ErrorView() {
  return (
    <ThemedView style={styles.center}>
      <StatusMessage kind="error" heading={t.db.errorTitle} body={t.db.errorBody} />
    </ThemedView>
  );
}

/** Navigation theme built from the design tokens so native chrome matches the app. */
function navigationTheme(scheme: 'light' | 'dark') {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const colors = Colors[scheme];
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
    },
  };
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
    <ThemeProvider value={navigationTheme(colorScheme === 'dark' ? 'dark' : 'light')}>
      {error ? (
        <ErrorView />
      ) : success ? (
        <SeededApp onSettled={hideSplash} />
      ) : (
        <ThemedView style={styles.center}>
          <StatusMessage kind="loading" heading={t.db.loading} />
        </ThemedView>
      )}
    </ThemeProvider>
  );
}

const styles = {
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
} as const;
