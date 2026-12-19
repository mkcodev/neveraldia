import { EmptyState } from '@/components/empty-state';
import { t } from '@/i18n/es';

export default function InventoryScreen() {
  return (
    <EmptyState
      title={t.inventory.title}
      heading={t.inventory.emptyTitle}
      body={t.inventory.emptyBody}
    />
  );
}
