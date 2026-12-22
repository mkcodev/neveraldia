import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { usePalette } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { PRESSED_OPACITY, Radius, Spacing } from '@/theme';

type Props = { week: number; expired: number; onPress: () => void };

/** Banner "N productos caducan esta semana"; the whole banner opens the expiring screen. */
export function ExpiryAlert({ week, expired, onPress }: Props) {
  const { expiry } = usePalette();
  const colors = expiry.soon;
  const title = t.ui.alert.title(week);
  const detail = expired > 0 ? t.ui.alert.expired(expired) : t.ui.alert.review;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      style={({ pressed }) => [
        styles.alert,
        { backgroundColor: colors.bg, opacity: pressed ? PRESSED_OPACITY : 1 },
      ]}>
      <Icon name="clock" size={22} color={colors.fg} />
      <View style={styles.text}>
        <ThemedText type="callout" style={{ color: colors.fg, fontWeight: '700' }}>
          {title}
        </ThemedText>
        <ThemedText type="callout" style={{ color: colors.fg, fontWeight: '500' }}>
          {detail}
        </ThemedText>
      </View>
      <Icon name="chevronRight" size={20} color={colors.fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: 56,
    paddingVertical: Spacing.two + Spacing.half,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
  },
  text: { flex: 1 },
});
