import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { IconName } from '@/components/icon';
import { ScreenHeader } from '@/components/screen-header';
import { StatusMessage } from '@/components/status-message';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth } from '@/theme';

type Props = {
  title: string;
  heading: string;
  body: string;
  icon?: IconName;
};

/** Whole-screen empty state: page title plus a friendly centered message. */
export function EmptyState({ title, heading, body, icon }: Props) {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title={title} />
        <ThemedView style={styles.empty}>
          <StatusMessage heading={heading} body={body} icon={icon} />
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingBottom: BottomTabInset },
  empty: { flex: 1, justifyContent: 'center' },
});
