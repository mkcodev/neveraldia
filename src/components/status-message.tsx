import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { Spacing } from '@/theme';

type Props = {
  /** `loading` shows a spinner instead of the icon. */
  kind?: 'empty' | 'error' | 'loading';
  icon?: IconName;
  heading: string;
  body?: string;
  action?: { label: string; icon?: IconName; onPress: () => void };
};

/** Centered empty / error / loading message for lists and screens. */
export function StatusMessage({ kind = 'empty', icon, heading, body, action }: Props) {
  const theme = useTheme();
  const iconName = icon ?? (kind === 'error' ? 'alert' : 'fridge');
  return (
    <View
      style={styles.container}
      accessibilityLiveRegion={kind === 'empty' ? 'none' : 'polite'}
      accessibilityRole={kind === 'error' ? 'alert' : undefined}>
      {kind === 'loading' ? (
        <ActivityIndicator size="large" color={theme.primary} accessibilityLabel={t.ui.loading} />
      ) : (
        <Icon name={iconName} size={40} color={theme.textSecondary} />
      )}
      <ThemedText type="heading" style={styles.centered}>
        {heading}
      </ThemedText>
      {body ? (
        <ThemedText
          type="callout"
          themeColor="textSecondary"
          style={[styles.centered, styles.body]}>
          {body}
        </ThemedText>
      ) : null}
      {action ? (
        <ActionButton
          variant="primary"
          label={action.label}
          icon={action.icon}
          onPress={action.onPress}
          style={styles.action}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.five,
  },
  centered: { textAlign: 'center' },
  body: { fontWeight: '500', maxWidth: 320 },
  action: { marginTop: Spacing.two },
});
