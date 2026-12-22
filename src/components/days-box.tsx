import { StyleSheet, View } from 'react-native';

import { daysBoxContent, expiryA11yLabel, expiryMetaLabel } from '@/components/expiry-display';
import { EXPIRY_ICONS, Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { usePalette, useTheme } from '@/hooks/use-theme';
import type { ExpiryStatus } from '@/lib/expiry';
import { Radius, tabularNums } from '@/theme';

type Props = {
  status: ExpiryStatus;
  expiresAt: string | null;
  /** `row` 52×48 for inventory rows; `card` 60 wide and stretched for expiring cards. */
  variant?: 'row' | 'card';
};

/** Days left until expiry: number (or "Hoy"/"—") + unit, coloured by state, read aloud in full. */
export function DaysBox({ status, expiresAt, variant = 'row' }: Props) {
  const { expiry } = usePalette();
  const colors = expiry[status.kind];
  const { value, unit } = daysBoxContent(status);
  return (
    <View
      accessible
      accessibilityLabel={expiryA11yLabel(status, expiresAt)}
      style={[
        styles.box,
        variant === 'card' ? styles.card : styles.row,
        { backgroundColor: colors.bg },
      ]}>
      <ThemedText type="heading" style={[styles.value, { color: colors.fg }]}>
        {value}
      </ThemedText>
      {unit ? (
        <ThemedText type="caption" style={[styles.unit, { color: colors.fg }]}>
          {unit}
        </ThemedText>
      ) : null}
    </View>
  );
}

type MetaProps = { status: ExpiryStatus; expiresAt: string | null; prefix?: string };

/** State icon + label ("Caduca pronto · el 24 dic"); urgent states use the state colour. */
export function ExpiryMeta({ status, expiresAt, prefix }: MetaProps) {
  const theme = useTheme();
  const { expiry } = usePalette();
  const calm = status.kind === 'ok' || status.kind === 'none';
  const color = calm ? theme.textSecondary : expiry[status.kind].fg;
  const label = expiryMetaLabel(status, expiresAt);
  return (
    <View style={styles.meta}>
      <Icon name={EXPIRY_ICONS[status.kind]} size={15} color={color} />
      <ThemedText
        type="meta"
        numberOfLines={1}
        style={[styles.metaText, { color, fontWeight: calm ? '500' : '600' }]}>
        {prefix ? `${prefix} · ${label}` : label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  row: { width: 52, height: 48 },
  card: { width: 60, minHeight: 64, alignSelf: 'stretch' },
  value: { fontSize: 18, lineHeight: 20, fontWeight: '800', ...tabularNums },
  unit: { marginTop: 3 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { flexShrink: 1 },
});
