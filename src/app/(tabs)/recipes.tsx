import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { listRecipeMatches, loadRecipes } from '@/db/repositories/recipes';
import { t } from '@/i18n/es';
import type { RecipeFilter, RecipeMatch } from '@/lib/recipes/match';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/theme';

const FILTERS: RecipeFilter[] = ['all', 'cookable', 'almost'];
const recipes = loadRecipes();

function RecipeCard({ match, onCook }: { match: RecipeMatch; onCook: () => void }) {
  const { recipe } = match;
  const have = match.matches.filter((m) => m.status === 'ok');
  const lacking = match.matches.filter((m) => m.status !== 'ok' && !m.ingredient.optional);
  const hasAny = match.matches.some((m) => m.status !== 'missing');
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText type="subtitle">{recipe.name}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {t.recipes.minutes(recipe.minutes)} · {t.recipes.servings(recipe.servings)}
      </ThemedText>
      {match.earliestExpiry && match.canCook ? (
        <ThemedText type="small">⏰ {t.recipes.expiresSoon(match.earliestExpiry)}</ThemedText>
      ) : null}
      {have.length > 0 ? (
        <ThemedText type="small">
          ✓ {t.recipes.have}: {have.map((m) => m.ingredient.name).join(', ')}
        </ThemedText>
      ) : null}
      {lacking.length > 0 ? (
        <ThemedText type="smallBold">
          ✗ {t.recipes.missing}:{' '}
          {lacking
            .map((m) =>
              m.status === 'short'
                ? `${m.ingredient.name} (${t.recipes.short.toLowerCase()})`
                : m.ingredient.name,
            )
            .join(', ')}
        </ThemedText>
      ) : null}
      {hasAny ? (
        <ActionButton
          label={t.recipes.cook}
          accessibilityLabel={t.recipes.cookAccessibility(recipe.name)}
          variant={match.canCook ? 'primary' : 'secondary'}
          onPress={onCook}
        />
      ) : null}
    </ThemedView>
  );
}

export default function RecipesScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<RecipeFilter>('all');
  const [matches, setMatches] = useState<RecipeMatch[]>([]);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    try {
      setMatches(listRecipeMatches(db, filter, recipes));
      setError(false);
    } catch {
      setError(true);
    }
  }, [filter]);
  useFocusEffect(load);

  const noRecipes = recipes.length === 0;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="title" accessibilityRole="header">
          {t.recipes.title}
        </ThemedText>
        {!noRecipes ? (
          <View style={styles.chips}>
            {FILTERS.map((f) => (
              <Chip
                key={f}
                label={t.recipes.filters[f]}
                selected={filter === f}
                onPress={() => setFilter(f)}
              />
            ))}
          </View>
        ) : null}
        {error ? (
          <View style={styles.empty}>
            <ThemedText type="subtitle" style={styles.centered}>
              {t.inventory.errorTitle}
            </ThemedText>
            <ActionButton label={t.inventory.retry} onPress={load} />
          </View>
        ) : noRecipes || matches.length === 0 ? (
          <View style={styles.empty}>
            <ThemedText type="subtitle" style={styles.centered}>
              {noRecipes ? t.recipes.emptyTitle : t.recipes.noMatchTitle}
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.centered}>
              {noRecipes ? t.recipes.emptyBody : t.recipes.noMatchBody}
            </ThemedText>
          </View>
        ) : (
          <FlatList
            data={matches}
            keyExtractor={(m) => m.recipe.id}
            renderItem={({ item }) => (
              <RecipeCard
                match={item}
                onCook={() => router.push({ pathname: '/cook', params: { id: item.recipe.id } })}
              />
            )}
            contentContainerStyle={styles.list}
          />
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset,
    gap: Spacing.two,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  list: { gap: Spacing.two, paddingVertical: Spacing.two },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.one },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.two },
  centered: { textAlign: 'center' },
});
