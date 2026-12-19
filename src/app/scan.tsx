import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { findProductByBarcode } from '@/db/repositories/products';
import { t } from '@/i18n/es';
import { fetchOffProduct, isValidBarcode } from '@/lib/openfoodfacts';
import { MaxContentWidth, Spacing } from '@/theme';

type Phase = 'scanning' | 'looking' | 'message';

export default function ScanScreen() {
  const router = useRouter();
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

  if (!permission) return <ThemedView style={styles.center} />;

  if (!permission.granted) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText type="subtitle" accessibilityRole="header">
          {t.scan.permissionTitle}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.centered}>
          {permission.canAskAgain ? t.scan.permissionBody : t.scan.deniedBody}
        </ThemedText>
        {permission.canAskAgain ? (
          <ActionButton
            label={t.scan.grant}
            variant="primary"
            onPress={() => void requestPermission()}
          />
        ) : null}
        <ActionButton label={t.scan.manual} onPress={() => goAdd({})} />
        <ActionButton label={t.scan.close} onPress={() => router.back()} />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="subtitle" accessibilityRole="header">
          {t.scan.title}
        </ThemedText>
        <View style={styles.camera}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a'] }}
            onBarcodeScanned={phase === 'scanning' ? onScanned : undefined}
          />
        </View>
        {phase === 'scanning' ? (
          <ThemedText themeColor="textSecondary">{t.scan.hint}</ThemedText>
        ) : null}
        {phase === 'looking' ? (
          <ThemedText accessibilityLiveRegion="polite">{t.scan.looking}</ThemedText>
        ) : null}
        {phase === 'message' ? (
          <View style={styles.messageBox}>
            <ThemedText accessibilityRole="alert">⚠ {message}</ThemedText>
            <View style={styles.buttons}>
              <ActionButton label={t.scan.retry} onPress={reset} />
              <ActionButton
                label={t.scan.manual}
                variant="primary"
                onPress={() => goAdd(barcode ? { barcode } : {})}
              />
            </View>
          </View>
        ) : null}
        <ActionButton label={t.scan.close} onPress={() => router.back()} />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  camera: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  centered: { textAlign: 'center' },
  messageBox: { gap: Spacing.two },
  buttons: { flexDirection: 'row', gap: Spacing.two, flexWrap: 'wrap' },
});
