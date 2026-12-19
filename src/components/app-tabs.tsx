import { NativeTabs } from 'expo-router/native-tabs';

import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';

export default function AppTabs() {
  const colors = useTheme();

  return (
    <NativeTabs
      backgroundColor={colors.background}
      indicatorColor={colors.backgroundSelected}
      labelStyle={{ selected: { color: colors.text } }}>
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
