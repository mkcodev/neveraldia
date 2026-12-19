import { StyleSheet } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { t } from '@/i18n/es';
import { Spacing } from '@/theme';

type Props = { message: string; onUndo: () => void };

export function UndoBar({ message, onUndo }: Props) {
  return (
    <ThemedView type="backgroundSelected" style={styles.bar} accessibilityLiveRegion="polite">
      <ThemedText style={styles.message}>{message}</ThemedText>
      <ActionButton label={t.inventory.undo} onPress={onUndo} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    padding: Spacing.two,
    paddingLeft: Spacing.three,
    gap: Spacing.two,
  },
  message: { flexShrink: 1 },
});
