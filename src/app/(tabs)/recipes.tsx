import { EmptyState } from '@/components/empty-state';
import { t } from '@/i18n/es';

export default function RecipesScreen() {
  return (
    <EmptyState title={t.recipes.title} heading={t.recipes.emptyTitle} body={t.recipes.emptyBody} />
  );
}
