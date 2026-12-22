import { StyleSheet, View } from 'react-native';

import { DaysBox } from '@/components/days-box';
import { expiryMetaLabel } from '@/components/expiry-display';
import {
  BatchActionButtons,
  batchActions,
  quantityLabel,
  type Run,
} from '@/components/inventory-row';
import { ThemedText } from '@/components/themed-text';
import type { InventoryEntry } from '@/db/repositories/inventory';
import { usePalette, useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { expiryStatus } from '@/lib/expiry';
import { Radius, Spacing, tabularNums } from '@/theme';

type Props = { entry: InventoryEntry; today: string; run: Run };

/** Card of the expiring screen: tall days box, name + quantity, zone + expiry, stock actions. */
export function ExpiringCard({ entry, today, run }: Props) {
  const theme = useTheme();
  const { zones } = usePalette();
  const { batch, product } = entry;
  const status = expiryStatus(batch.expiresAt, today);
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.head}>
        <DaysBox status={status} expiresAt={batch.expiresAt} variant="card" />
        <View style={styles.main}>
          <View style={styles.titleLine}>
            <ThemedText type="body" style={styles.name}>
              {product.name}
            </ThemedText>
            <ThemedText type="body" style={tabularNums}>
              {quantityLabel(entry)}
            </ThemedText>
          </View>
          <View style={styles.zoneLine}>
            {/* Decorative: the zone name is always written next to it. */}
            <View style={[styles.dot, { backgroundColor: zones[batch.zone].color }]} />
            <ThemedText type="meta" themeColor="textSecondary" style={styles.zoneText}>
              {t.zones[batch.zone]} · {expiryMetaLabel(status, batch.expiresAt)}
            </ThemedText>
          </View>
        </View>
      </View>
      {/* Full card width, so three actions fit without truncating their labels. */}
      <BatchActionButtons actions={batchActions(entry, today, run)} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.twoHalf,
    padding: Spacing.twoHalf,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  head: { flexDirection: 'row', gap: Spacing.twoHalf },
  main: { flex: 1, minWidth: 0 },
  titleLine: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  name: { flexShrink: 1 },
  zoneLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + Spacing.half,
    marginTop: Spacing.one,
  },
  // The artboard uses a 3 dp radius; there is no token for it, so the dot is round.
  dot: { width: 10, height: 10, borderRadius: Radius.pill },
  zoneText: { flexShrink: 1, fontWeight: '500' },
});
