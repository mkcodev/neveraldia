import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { Icon } from '@/components/icon';
import { ScreenHeader } from '@/components/screen-header';
import { StatusMessage } from '@/components/status-message';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { findProductByBarcode } from '@/db/repositories/products';
import { usePalette, useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { modalsUi } from '@/i18n/es-modals';
import { fetchOffProduct, isValidBarcode } from '@/lib/openfoodfacts';
import { Colors, MaxContentWidth, MIN_TOUCH_TARGET, Radius, Spacing } from '@/theme';

/**
 * The viewfinder sits on the live camera image, whose brightness does not follow the app
 * theme, so it always uses the light `surface` token (white) instead of the scheme colour.
 */
const VIEWFINDER_COLOR = Colors.light.surface;

type Phase = 'scanning' | 'looking' | 'message';

export default function ScanScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { expiry } = usePalette();
  const [permission, requestPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>('scanning');
  const [message, setMessage] = useState('');
  const [barcode, setBarcode] = useState('');
  const busy = useRef(false);

  const goAdd = (params: Record<string, string>) => router.replace({ pathname: '/add', params });

  const onScanned = async ({ data }: { data: string }) => {
    if (busy.current) return;
    busy.current = true;
    if (!isValidBarcode(data)) {
      setMessage(t.scan.invalid);
      setPhase('message');
      return;
    }
    setBarcode(data);
    setPhase('looking');
    // Local cache first: a product scanned before works without internet.
    try {
      const known = findProductByBarcode(db, data);
      if (known) return goAdd({ productId: known.id, barcode: data });
    } catch {
      // fall through to the online lookup
    }
    const result = await fetchOffProduct(data);
    if (result.kind === 'found') {
      const p = result.product;
      return goAdd({
        barcode: data,
        name: p.name,
        category: p.category,
        ...(p.quantity && p.unit ? { quantity: String(p.quantity), unit: p.unit } : {}),
      });
    }
    setMessage(
      result.kind === 'not_found'
        ? t.scan.notFound
        : result.reason === 'rate_limit'
          ? t.scan.rateLimit
          : result.reason === 'invalid'
            ? t.scan.invalid
            : t.scan.offline,
    );
    setPhase('message');
  };

  const reset = () => {
    busy.current = false;
    setPhase('scanning');
  };

  const close = () => router.back();

  if (!permission) {
    return (
      <Shell title={t.scan.title} onClose={close}>
        <View style={styles.center}>
          <StatusMessage kind="loading" heading={modalsUi.scan.checkingPermission} />
        </View>
      </Shell>
    );
  }

  if (!permission.granted) {
    return (
      <Shell title={t.scan.title} onClose={close}>
        <ScrollView contentContainerStyle={styles.permission}>
          <StatusMessage
            icon="camera"
            heading={t.scan.permissionTitle}
            body={permission.canAskAgain ? t.scan.permissionBody : t.scan.deniedBody}
            action={
              permission.canAskAgain
                ? { label: t.scan.grant, icon: 'camera', onPress: () => void requestPermission() }
                : undefined
            }
          />
          <View style={styles.permissionActions}>
            <ActionButton
              label={t.scan.manual}
              icon="pen"
              variant={permission.canAskAgain ? 'secondary' : 'primary'}
              onPress={() => goAdd({})}
            />
            <ActionButton label={t.scan.close} onPress={close} />
          </View>
        </ScrollView>
      </Shell>
    );
  }

  const warning = expiry.soon;

  return (
    <Shell title={t.scan.title} onClose={close}>
      <View
        style={[styles.camera, { backgroundColor: theme.surfaceMuted }]}
        accessible
        accessibilityLabel={modalsUi.scan.camera}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a'] }}
          onBarcodeScanned={phase === 'scanning' ? onScanned : undefined}
        />
        <View style={styles.overlay} pointerEvents="none">
          <View style={[styles.viewfinder, { borderColor: VIEWFINDER_COLOR }]} />
        </View>
      </View>

      <View style={styles.panel}>
        {phase === 'scanning' ? (
          <View style={styles.statusRow}>
            <Icon name="scan" size={22} color={theme.textSecondary} />
            <ThemedText type="callout" themeColor="textSecondary" style={styles.statusText}>
              {t.scan.hint}
            </ThemedText>
          </View>
        ) : null}
        {phase === 'looking' ? (
          <View style={styles.statusRow} accessibilityLiveRegion="polite">
            <ActivityIndicator color={theme.primary} accessibilityElementsHidden />
            <ThemedText type="callout" style={styles.statusText}>
              {t.scan.looking}
            </ThemedText>
          </View>
        ) : null}
        {phase === 'message' ? (
          <>
            <View
              accessibilityRole="alert"
              style={[styles.notice, { backgroundColor: warning.bg }]}>
              <Icon name="alert" size={20} color={warning.fg} />
              <ThemedText type="callout" style={[styles.statusText, { color: warning.fg }]}>
                {message}
              </ThemedText>
            </View>
            <View style={styles.buttons}>
              <ActionButton label={t.scan.retry} icon="scan" onPress={reset} style={styles.grow} />
              <ActionButton
                label={t.scan.manual}
                icon="pen"
                variant="primary"
                onPress={() => goAdd(barcode ? { barcode } : {})}
                style={styles.grow}
              />
            </View>
          </>
        ) : null}
      </View>
    </Shell>
  );
}

/** Modal frame: safe area, max width and the header with its close button. */
function Shell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScreenHeader
          title={title}
          action={{ icon: 'close', accessibilityLabel: t.scan.close, onPress: onClose }}
        />
        {children}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
  center: { flex: 1, justifyContent: 'center' },
  permission: { flexGrow: 1, justifyContent: 'center', paddingBottom: Spacing.four },
  permissionActions: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.threeHalf,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 360,
  },
  camera: {
    flex: 1,
    marginHorizontal: Spacing.three,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewfinder: {
    width: '72%',
    aspectRatio: 1.6,
    borderWidth: 3,
    borderRadius: Radius.md,
  },
  panel: {
    paddingHorizontal: Spacing.threeHalf,
    paddingVertical: Spacing.three,
    gap: Spacing.twoHalf,
  },
  statusRow: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
  },
  statusText: { flex: 1, fontWeight: '600' },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: Spacing.two + Spacing.half,
    paddingHorizontal: Spacing.twoHalf + Spacing.half,
    borderRadius: Radius.md,
  },
  buttons: { flexDirection: 'row', gap: Spacing.two },
  grow: { flex: 1 },
});
