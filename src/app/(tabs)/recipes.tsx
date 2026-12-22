import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { Chip } from '@/components/chip';
import { formatShortDate } from '@/components/expiry-display';
import { Icon, type IconName } from '@/components/icon';
import { ListGroup } from '@/components/list-group';
import { ScreenHeader } from '@/components/screen-header';
import { StatusMessage } from '@/components/status-message';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { suggestWithAi } from '@/db/repositories/ai';
import { listRecipeMatches, loadRecipes } from '@/db/repositories/recipes';
import { usePalette, useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { listsUi } from '@/i18n/es-lists';
import type { RecipeFilter, RecipeMatch } from '@/lib/recipes/match';
import { BottomTabInset, MaxContentWidth, MIN_TOUCH_TARGET, Radius, Spacing } from '@/theme';

const FILTERS: RecipeFilter[] = ['all', 'cookable', 'almost'];
const recipes = loadRecipes();

type Tone = 'expired' | 'soon' | 'ok' | 'none';

/** Small status tag: icon plus text on a state colour, never colour alone. */
function Tag({ tone, icon, label }: { tone: Tone; icon: IconName; label: string }) {
  const colors = usePalette().expiry[tone];
  return (
    <View style={[styles.tag, { backgroundColor: colors.bg }]}>
      <Icon name={icon} size={15} color={colors.fg} />
      <ThemedText type="meta" style={{ color: colors.fg }}>
        {label}
      </ThemedText>
    </View>
  );
}

/** Inline error with icon and text, so it never relies on colour alone. */
function InlineError({ message }: { message: string }) {
  const colors = usePalette().expiry.expired;
  return (
    <View accessibilityRole="alert" style={[styles.alert, { backgroundColor: colors.bg }]}>
      <Icon name="alert" size={20} color={colors.fg} />
      <ThemedText type="callout" style={[styles.flex, { color: colors.fg }]}>
        {message}
      </ThemedText>
    </View>
  );
}

/** Icon followed by wrapping text, for ingredient lines. */
function IconLine({
  icon,
  color,
  children,
}: {
  icon: IconName;
  color: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.line}>
      <View style={styles.lineIcon}>
        <Icon name={icon} size={16} color={color} />
      </View>
      <ThemedText type="callout" style={[styles.flex, { color }]}>
        {children}
      </ThemedText>
    </View>
  );
}

function RecipeCard({ match, onCook }: { match: RecipeMatch; onCook: () => void }) {
  const theme = useTheme();
  const { recipe } = match;
  const have = match.matches.filter((m) => m.status === 'ok');
  const lacking = match.matches.filter((m) => m.status !== 'ok' && !m.ingredient.optional);
  const hasAny = match.matches.some((m) => m.status !== 'missing');
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.cardTop}>
        <ThemedText type="body" style={styles.flex}>
          {recipe.name}
        </ThemedText>
        <View style={styles.time}>
          <Icon name="clock" size={15} color={theme.textSecondary} />
          <ThemedText type="meta" themeColor="textSecondary">
            {t.recipes.minutes(recipe.minutes)}
          </ThemedText>
        </View>
      </View>
      <ThemedText type="meta" themeColor="textSecondary">
        {t.recipes.servings(recipe.servings)}
      </ThemedText>

      <View style={styles.tags}>
        {match.canCook ? (
          <Tag tone="ok" icon="check" label={listsUi.recipes.canCook} />
        ) : (
          <Tag tone="none" icon="minus" label={listsUi.recipes.missingCount(match.missingCount)} />
        )}
        {match.earliestExpiry && match.canCook ? (
          <Tag
            tone="soon"
            icon="clock"
            label={t.recipes.expiresSoon(formatShortDate(match.earliestExpiry))}
          />
        ) : null}
      </View>

      {have.length > 0 ? (
        <IconLine icon="check" color={theme.textSecondary}>
          {t.recipes.have}: {have.map((m) => m.ingredient.name).join(', ')}
        </IconLine>
      ) : null}
      {lacking.length > 0 ? (
        <IconLine icon="close" color={theme.text}>
          {t.recipes.missing}:{' '}
          {lacking
            .map((m) =>
              m.status === 'short'
                ? `${m.ingredient.name} (${t.recipes.short.toLowerCase()})`
                : m.ingredient.name,
            )
            .join(', ')}
        </IconLine>
      ) : null}
      {hasAny ? (
        <ActionButton
          label={t.recipes.cook}
          accessibilityLabel={t.recipes.cookAccessibility(recipe.name)}
          variant={match.canCook ? 'primary' : 'secondary'}
          size="sm"
          icon="utensils"
          onPress={onCook}
          style={styles.cook}
        />
      ) : null}
    </View>
  );
}

export default function RecipesScreen() {
  const router = useRouter();
  const theme = useTheme();
  const [filter, setFilter] = useState<RecipeFilter>('all');
  const [matches, setMatches] = useState<RecipeMatch[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [ideas, setIdeas] = useState<{ title: string; uses: string[]; summary: string }[] | null>(
    null,
  );
  const [ideaError, setIdeaError] = useState<string | null>(null);
  const [ideaBusy, setIdeaBusy] = useState(false);

  const load = useCallback(() => {
    try {
      setMatches(listRecipeMatches(db, filter, recipes));
      setError(false);
    } catch {
      setError(true);
    }
    setLoaded(true);
  }, [filter]);
  useFocusEffect(load);

  const surprise = async () => {
    setIdeaBusy(true);
    setIdeaError(null);
    const outcome = await suggestWithAi(db, { baseUrl: process.env.EXPO_PUBLIC_API_URL });
    setIdeaBusy(false);
    if (outcome.kind === 'error') {
      setIdeas(null);
      setIdeaError(t.recipes.surpriseErrors[outcome.reason]);
      return;
    }
    setIdeas(outcome.ideas);
    if (outcome.ideas.length === 0) setIdeaError(t.recipes.surpriseNone);
  };

  const noRecipes = recipes.length === 0;

  const header = (
    <View style={styles.headerBlock}>
      {!noRecipes ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityLabel={listsUi.recipes.filtersLabel}
          contentContainerStyle={styles.chips}>
          {FILTERS.map((f) => (
            <Chip
              key={f}
              label={t.recipes.filters[f]}
              selected={filter === f}
              onPress={() => setFilter(f)}
            />
          ))}
        </ScrollView>
      ) : null}

      <View
        style={[
          styles.card,
          styles.surpriseCard,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}>
        <View style={styles.surpriseTop}>
          <View style={[styles.badge, { backgroundColor: theme.tabActive }]}>
            <Icon name="sparkles" size={20} color={theme.tabActiveText} />
          </View>
          <ThemedText type="section" style={styles.flex}>
            {listsUi.recipes.surpriseHeading}
          </ThemedText>
        </View>
        <ThemedText type="meta" themeColor="textSecondary" style={styles.regular}>
          {t.recipes.surprisePrivacy}
        </ThemedText>
        <ActionButton
          label={ideaBusy ? t.recipes.surpriseWorking : t.recipes.surprise}
          icon="sparkles"
          disabled={ideaBusy}
          onPress={() => void surprise()}
        />
        {ideaError ? <InlineError message={ideaError} /> : null}
        {ideas && ideas.length > 0 ? (
          <View style={styles.ideas} accessibilityLiveRegion="polite">
            <ThemedText type="callout" style={styles.bold}>
              {t.recipes.surpriseTitle}
            </ThemedText>
            <ListGroup>
              {ideas.map((idea) => (
                <View key={idea.title} style={[styles.idea, { backgroundColor: theme.background }]}>
                  <ThemedText type="callout" style={styles.bold}>
                    {idea.title}
                  </ThemedText>
                  <ThemedText type="callout" style={styles.regular}>
                    {idea.summary}
                  </ThemedText>
                  {idea.uses.length > 0 ? (
                    <ThemedText type="meta" themeColor="textSecondary">
                      {t.recipes.surpriseUses(idea.uses)}
                    </ThemedText>
                  ) : null}
                </View>
              ))}
            </ListGroup>
          </View>
        ) : null}
      </View>
    </View>
  );

  const empty = !loaded ? (
    <StatusMessage kind="loading" heading={listsUi.recipes.loading} />
  ) : error ? (
    <StatusMessage
      kind="error"
      heading={listsUi.recipes.errorTitle}
      body={listsUi.recipes.errorBody}
      action={{ label: t.ui.retry, onPress: load }}
    />
  ) : (
    <StatusMessage
      icon="utensils"
      heading={noRecipes ? t.recipes.emptyTitle : t.recipes.noMatchTitle}
      body={noRecipes ? t.recipes.emptyBody : t.recipes.noMatchBody}
    />
  );

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <FlatList
          data={!loaded || error || noRecipes ? [] : matches}
          keyExtractor={(m) => m.recipe.id}
          ListHeaderComponent={
            <>
              <ScreenHeader
                title={t.recipes.title}
                subtitle={
                  loaded && !error && !noRecipes ? listsUi.recipes.count(matches.length) : undefined
                }
              />
              {header}
            </>
          }
          ListEmptyComponent={empty}
          renderItem={({ item }) => (
            <View style={styles.item}>
              <RecipeCard
                match={item}
                onCook={() => router.push({ pathname: '/cook', params: { id: item.recipe.id } })}
              />
            </View>
          )}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingBottom: BottomTabInset },
  list: { gap: Spacing.twoHalf, paddingBottom: Spacing.four },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  regular: { fontWeight: '500' },
  headerBlock: { gap: Spacing.twoHalf, paddingBottom: Spacing.one },
  chips: { gap: Spacing.two, paddingHorizontal: Spacing.three },
  item: { paddingHorizontal: Spacing.three },
  surpriseCard: { marginHorizontal: Spacing.three },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.twoHalf,
    gap: Spacing.two,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  time: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, minHeight: 22 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + Spacing.half,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.sm,
  },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  lineIcon: { paddingTop: Spacing.half },
  cook: { alignSelf: 'flex-start', marginTop: Spacing.one },
  surpriseTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.twoHalf },
  badge: {
    width: MIN_TOUCH_TARGET - Spacing.one,
    height: MIN_TOUCH_TARGET - Spacing.one,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ideas: { gap: Spacing.two },
  idea: { padding: Spacing.twoHalf, gap: Spacing.half },
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.twoHalf,
    borderRadius: Radius.md,
  },
});
