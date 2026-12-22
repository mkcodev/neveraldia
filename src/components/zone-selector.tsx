import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, ZONE_ICONS } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { ZONES, type Zone } from '@/db/enums';
import { usePalette, useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { MIN_TOUCH_TARGET, PRESSED_OPACITY, Radius, Shadows, Spacing } from '@/theme';

export type ZoneFilter = Zone | 'all';

type Props = { value: ZoneFilter; onChange: (value: ZoneFilter) => void };

/** Segmented zone filter: "Todo" plus one option per zone, each with its icon and colour. */
export function ZoneSelector({ value, onChange }: Props) {
  const theme = useTheme();
  const { zones } = usePalette();
  const options: ZoneFilter[] = ['all', ...ZONES];
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={t.ui.zoneSelector.label}
      style={[styles.track, { backgroundColor: theme.surfaceMuted }]}>
      {options.map((option) => {
        const selected = option === value;
        const label = option === 'all' ? t.ui.zoneSelector.all : t.ui.zoneSelector.short[option];
        const iconColor = selected
          ? option === 'all'
            ? theme.primary
            : zones[option].color
          : theme.textSecondary;
        return (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            accessibilityRole="tab"
            accessibilityLabel={option === 'all' ? label : t.zones[option]}
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.option,
              selected && [styles.selected, { backgroundColor: theme.surface }],
              { opacity: pressed ? PRESSED_OPACITY : 1 },
            ]}>
            <Icon
              name={option === 'all' ? 'all' : ZONE_ICONS[option]}
              size={16}
              color={iconColor}
            />
            <ThemedText
              type="meta"
              numberOfLines={1}
              style={{
                color: selected ? theme.text : theme.textSecondary,
                fontWeight: selected ? '700' : '600',
              }}>
              {label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', gap: Spacing.half, padding: Spacing.one, borderRadius: Radius.lg },
  option: {
    // Width follows the label so the longest zone name is not truncated.
    flexGrow: 1,
    flexBasis: 'auto',
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: Radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.half,
  },
  selected: Shadows.segment,
});
