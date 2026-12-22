import { StyleSheet, View } from 'react-native';

import { summaryLine, type ExpirySummary } from '@/components/expiry-display';
import { Icon, ZONE_ICONS } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import type { Zone } from '@/db/enums';
import { usePalette, useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { Radius, Spacing } from '@/theme';

type Props = { zone: Zone; summary: ExpirySummary };

/** Header card shown when a single zone is selected: icon tile, product count, urgency line. */
export function ZoneSummary({ zone, summary }: Props) {
  const theme = useTheme();
  const { zones } = usePalette();
  const colors = zones[zone];
  return (
    <View
      accessible
      accessibilityLabel={`${t.zones[zone]}: ${t.ui.zoneSummary.count(summary.total)}. ${summaryLine(summary)}`}
      style={[styles.card, { backgroundColor: colors.tint }]}>
      <View style={[styles.tile, { backgroundColor: colors.color }]}>
        <Icon name={ZONE_ICONS[zone]} size={26} color={theme.background} />
      </View>
      <View style={styles.text}>
        <ThemedText type="heading">{t.ui.zoneSummary.count(summary.total)}</ThemedText>
        <ThemedText type="callout" themeColor="textSecondary" style={styles.line}>
          {summaryLine(summary)}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: Spacing.three,
    borderRadius: Radius.xl,
  },
  tile: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  line: { fontWeight: '500' },
});
