import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { MIN_TOUCH_TARGET, PRESSED_OPACITY, Radius, Spacing } from '@/theme';

type Props = {
  label: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  /** `md` (48 high) for screen actions, `sm` (44 high) for actions inside rows and cards. */
  size?: 'md' | 'sm';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function ActionButton({
  label,
  accessibilityLabel,
  accessibilityHint,
  onPress,
  variant = 'secondary',
  size = 'md',
  icon,
  disabled,
  style,
}: Props) {
  const theme = useTheme();
  const primary = variant === 'primary';
  const foreground = primary ? theme.onPrimary : theme.text;
  const small = size === 'sm';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.button,
        small ? styles.small : styles.medium,
        {
          backgroundColor: primary ? theme.primary : theme.surfaceMuted,
          opacity: disabled ? 0.5 : pressed ? PRESSED_OPACITY : 1,
        },
        style,
      ]}>
      {icon ? <Icon name={icon} size={small ? 18 : 20} color={foreground} /> : null}
      <ThemedText
        type={small ? 'meta' : 'callout'}
        style={[styles.label, { color: foreground }]}
        numberOfLines={1}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    gap: Spacing.one + Spacing.half,
    justifyContent: 'center',
    alignItems: 'center',
  },
  medium: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.md },
  small: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: Spacing.twoHalf,
    borderRadius: Radius.sm,
  },
  label: { fontWeight: '700' },
});
