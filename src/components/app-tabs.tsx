import { NativeTabs } from 'expo-router/native-tabs';

import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';

export default function AppTabs() {
  const colors = useTheme();

  return (
    <NativeTabs
      backgroundColor={colors.tabBackground}
      indicatorColor={colors.tabActive}
      iconColor={{ default: colors.textSecondary, selected: colors.tabActiveText }}
      labelStyle={{
        default: { color: colors.textSecondary, fontSize: 12 },
        selected: { color: colors.text, fontSize: 12, fontWeight: '700' },
      }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t.tabs.inventory}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="kitchen" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="expiring">
        <NativeTabs.Trigger.Label>{t.tabs.expiring}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="schedule" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="shopping">
        <NativeTabs.Trigger.Label>{t.tabs.shopping}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="shopping_cart" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="recipes">
        <NativeTabs.Trigger.Label>{t.tabs.recipes}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="restaurant_menu" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>{t.tabs.settings}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
