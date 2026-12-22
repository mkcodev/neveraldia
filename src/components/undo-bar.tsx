import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { Radius, Shadows, Spacing } from '@/theme';

type Props = { message: string; onUndo: () => void };

/** Snackbar confirming an action, with "Deshacer". Announced politely to screen readers. */
export function UndoBar({ message, onUndo }: Props) {
  const theme = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.bar, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <ThemedText type="callout" style={styles.message}>
        {message}
      </ThemedText>
      <ActionButton label={t.inventory.undo} icon="undo" size="sm" onPress={onUndo} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.two,
    paddingLeft: Spacing.three,
    gap: Spacing.two,
    ...Shadows.floating,
  },
  message: { flexShrink: 1 },
});
