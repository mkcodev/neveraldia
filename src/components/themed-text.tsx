import { StyleSheet, Text, type TextProps } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { Typography, type ThemeColor } from '@/theme';

export type TextVariant =
  | 'display'
  | 'heading'
  | 'body'
  | 'section'
  | 'callout'
  | 'meta'
  | 'overline'
  | 'caption'
  // Legacy names, mapped onto the new scale until every screen is migrated (#29).
  | 'default'
  | 'title'
  | 'subtitle'
  | 'small'
  | 'smallBold';

export type ThemedTextProps = TextProps & {
  type?: TextVariant;
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  display: Typography.display,
  heading: Typography.title,
  body: Typography.body,
  section: Typography.section,
  callout: Typography.callout,
  meta: Typography.meta,
  overline: Typography.overline,
  caption: Typography.caption,
  default: { ...Typography.body, fontWeight: '500' },
  title: Typography.display,
  subtitle: Typography.title,
  small: { ...Typography.callout, fontWeight: '500' },
  smallBold: { ...Typography.callout, fontWeight: '700' },
});
