import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { MIN_TOUCH_TARGET, PRESSED_OPACITY, Radius, Spacing } from '@/theme';

type Action = { icon: IconName; accessibilityLabel: string; onPress: () => void };

type Props = {
  title: string;
  subtitle?: string;
  /** Optional round icon button on the right (e.g. view options, close). */
  action?: Action;
  /** Optional back/close button on the left (modals). */
  leading?: Action;
};

/** Large screen title, left aligned, with optional icon buttons. */
export function ScreenHeader({ title, subtitle, action, leading }: Props) {
  return (
    <View style={styles.header}>
      <View style={styles.row}>
        {leading ? <RoundButton {...leading} /> : null}
        <ThemedText
          type="display"
          accessibilityRole="header"
          style={styles.title}
          numberOfLines={2}>
          {title}
        </ThemedText>
        {action ? <RoundButton {...action} /> : null}
      </View>
      {subtitle ? (
        <ThemedText type="section" themeColor="textSecondary" style={styles.subtitle}>
          {subtitle}
        </ThemedText>
      ) : null}
    </View>
  );
}

function RoundButton({ icon, accessibilityLabel, onPress }: Action) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: theme.surfaceMuted, opacity: pressed ? PRESSED_OPACITY : 1 },
      ]}>
      <Icon name={icon} size={22} color={theme.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: Spacing.two,
    paddingBottom: Spacing.twoHalf,
    paddingHorizontal: Spacing.threeHalf,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.twoHalf },
  title: { flex: 1 },
  subtitle: { fontWeight: '500', marginTop: Spacing.one },
  button: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
