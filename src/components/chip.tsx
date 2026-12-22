import { Pressable, StyleSheet } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { MIN_TOUCH_TARGET, PRESSED_OPACITY, Radius, Spacing } from '@/theme';

type Props = {
  label: string;
  selected?: boolean;
  onPress: () => void;
};

/** Toggle chip. Selection is shown by fill, weight and a check icon, never by colour alone. */
export function Chip({ label, selected = false, onPress }: Props) {
  const theme = useTheme();
  const color = selected ? theme.tabActiveText : theme.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? theme.tabActive : theme.surfaceMuted,
          opacity: pressed ? PRESSED_OPACITY : 1,
        },
      ]}>
      {selected ? <Icon name="check" size={16} color={color} /> : null}
      <ThemedText type="callout" style={{ color, fontWeight: selected ? '700' : '600' }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + Spacing.half,
  },
});
