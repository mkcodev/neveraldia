import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { loadRecipes, reverseSuggestions } from '@/db/repositories/recipes';
import { t } from '@/i18n/es';
import { toDateString } from '@/lib/dates';
import type { ReverseResult } from '@/lib/reverse-shopping';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/theme';

const recipes = loadRecipes();

export default function ShoppingScreen() {
  const [reverse, setReverse] = useState<ReverseResult | null>(null);

  const load = useCallback(() => {
    try {
      setReverse(reverseSuggestions(db, toDateString(new Date()), recipes));
    } catch {
      setReverse(null);
    }
  }, []);
  useFocusEffect(load);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="title" accessibilityRole="header">
            {t.shopping.title}
          </ThemedText>
          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText type="subtitle" accessibilityRole="header">
              {t.shopping.reverseTitle}
            </ThemedText>
            {recipes.length === 0 ? (
              <ThemedText themeColor="textSecondary">{t.shopping.reverseNoRecipes}</ThemedText>
            ) : reverse && reverse.suggestions.length > 0 ? (
              <View style={styles.list}>
                <ThemedText themeColor="textSecondary">{t.shopping.reverseBody}</ThemedText>
                {reverse.suggestions.map((s) => (
                  <ThemedText key={s.normalizedName}>
                    • {s.name} → {s.recipes.map((r) => r.name).join(', ')}
                  </ThemedText>
                ))}
                {reverse.alreadyHave.length > 0 ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {t.shopping.alreadyHave(reverse.alreadyHave)}
                  </ThemedText>
                ) : null}
              </View>
            ) : (
              <ThemedText themeColor="textSecondary">{t.shopping.emptyBody}</ThemedText>
            )}
          </ThemedView>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingBottom: BottomTabInset },
  content: { padding: Spacing.four, gap: Spacing.three },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  list: { gap: Spacing.one },
});
