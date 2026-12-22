import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { Radius, Shadows, Spacing } from '@/theme';

type Props = {
  onScan: () => void;
  onManual: () => void;
  onWrite: () => void;
  /** Positioning override (the bar floats 12 dp above the bottom edge by default). */
  style?: StyleProp<ViewStyle>;
};

/**
 * Floating add bar: "Escanear" (primary), "A mano", "Escribir".
 * Lists under it need `ADD_BAR_HEIGHT` + `Spacing.twoHalf` of bottom padding.
 */
export function AddBar({ onScan, onManual, onWrite, style }: Props) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="toolbar"
      accessibilityLabel={t.ui.addBar.label}
      style={[styles.bar, { backgroundColor: theme.surface, borderColor: theme.border }, style]}>
      <ActionButton
        variant="primary"
        icon="scan"
        label={t.ui.addBar.scan}
        accessibilityHint={t.ui.addBar.scanHint}
        onPress={onScan}
        style={styles.primary}
      />
      <ActionButton
        icon="pen"
        label={t.ui.addBar.manual}
        accessibilityHint={t.ui.addBar.manualHint}
        onPress={onManual}
        style={styles.secondary}
      />
      <ActionButton
        icon="chat"
        label={t.ui.addBar.write}
        accessibilityHint={t.ui.addBar.writeHint}
        onPress={onWrite}
        style={styles.secondary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: Spacing.twoHalf,
    right: Spacing.twoHalf,
    bottom: Spacing.twoHalf,
    flexDirection: 'row',
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: Radius.xxl,
    borderWidth: StyleSheet.hairlineWidth,
    ...Shadows.floating,
  },
  // Widths follow the labels so none is truncated on narrow phones.
  primary: { flexGrow: 1.3, flexBasis: 'auto', paddingHorizontal: Spacing.two },
  secondary: { flexGrow: 1, flexBasis: 'auto', paddingHorizontal: Spacing.two },
});
