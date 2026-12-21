import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Icon } from '@/components/icon';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { Radius, Spacing, Typography } from '@/theme';

type Props = Omit<TextInputProps, 'style'> & {
  value: string;
  onChangeText: (text: string) => void;
};

/** Search input: 48 high, surface with border, leading search icon. */
export function SearchField({ placeholder = t.ui.search, ...rest }: Props) {
  const theme = useTheme();
  return (
    <View style={[styles.field, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Icon name="search" size={20} color={theme.textSecondary} />
      <TextInput
        placeholder={placeholder}
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel={placeholder}
        returnKeyType="search"
        autoCorrect={false}
        style={[styles.input, { color: theme.text }]}
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.half,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  input: { flex: 1, minHeight: 46, fontSize: 16, fontWeight: Typography.callout.fontWeight },
});
