import { EmptyState } from '@/components/empty-state';
import { t } from '@/i18n/es';

export default function SettingsScreen() {
  return (
    <EmptyState
      title={t.settings.title}
      heading={t.settings.emptyTitle}
      body={t.settings.emptyBody}
    />
  );
}
