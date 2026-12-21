import { Children, Fragment, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { Radius } from '@/theme';

type Props = { children: ReactNode; style?: StyleProp<ViewStyle> };

/** Rounded surface that groups rows and draws a hairline between them. */
export function ListGroup({ children, style }: Props) {
  const theme = useTheme();
  const items = Children.toArray(children);
  return (
    <View
      style={[styles.group, { backgroundColor: theme.surface, borderColor: theme.border }, style]}>
      {items.map((child, index) => (
        <Fragment key={index}>
          {index > 0 ? (
            <View style={[styles.separator, { backgroundColor: theme.border }]} />
          ) : null}
          {child}
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { borderRadius: Radius.lg, borderWidth: 1, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth * 2 },
});
