import { EmptyState } from '@/components/empty-state';
import { t } from '@/i18n/es';

export default function ShoppingScreen() {
  return (
    <EmptyState
      title={t.shopping.title}
      heading={t.shopping.emptyTitle}
      body={t.shopping.emptyBody}
    />
  );
}
