import { StyleSheet, View } from 'react-native';

import { Icon, ZONE_ICONS } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import type { Zone } from '@/db/enums';
import { usePalette } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { Radius, Spacing, tabularNums } from '@/theme';

type Props = { zone: Zone; count: number };

/** Section title above a zone's list: icon badge, uppercase name, item count. */
export function ZoneHeading({ zone, count }: Props) {
  const { zones } = usePalette();
  const colors = zones[zone];
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={t.ui.zoneHeading(t.zones[zone], count)}
      style={styles.row}>
      <View style={[styles.badge, { backgroundColor: colors.tint }]}>
        <Icon name={ZONE_ICONS[zone]} size={15} color={colors.color} />
      </View>
      <ThemedText type="overline" themeColor="textSecondary" style={styles.name}>
        {t.zones[zone]}
      </ThemedText>
      <ThemedText type="meta" themeColor="textSecondary" style={tabularNums}>
        {count}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.one + Spacing.half,
    paddingHorizontal: Spacing.one,
  },
  badge: {
    width: 24,
    height: 24,
    borderRadius: Radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { flex: 1 },
});
