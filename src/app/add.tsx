import { useLocalSearchParams, useRouter } from 'expo-router';
import { eq } from 'drizzle-orm';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { CATEGORIES, UNITS, ZONES, type Category, type Unit, type Zone } from '@/db/enums';
import { attachBarcode, findOrCreateProduct, searchProducts } from '@/db/repositories/products';
import { setMinStock } from '@/db/repositories/shopping';
import { addBatch } from '@/db/repositories/stock';
import { products as productsTable } from '@/db/schema';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { addDays, isValidDateString, toDateString } from '@/lib/dates';
import { rescheduleExpiryNotifications } from '@/notifications';
import { MaxContentWidth, MIN_TOUCH_TARGET, Spacing } from '@/theme';

type Product = typeof productsTable.$inferSelect;
type Errors = Partial<Record<'name' | 'quantity' | 'date' | 'save', string>>;

export default function AddProductScreen() {
  const router = useRouter();
  const theme = useTheme();
  const params = useLocalSearchParams<{
    productId?: string;
    barcode?: string;
    name?: string;
    category?: string;
    quantity?: string;
    unit?: string;
  }>();
  const [known] = useState<Product | null>(() => {
    if (!params.productId) return null;
    try {
      return (
        db.select().from(productsTable).where(eq(productsTable.id, params.productId)).get() ?? null
      );
    } catch {
      return null;
    }
  });
  const barcode = params.barcode || null;
  const paramCategory = CATEGORIES.find((c) => c === params.category) as Category | undefined;
  const paramUnit = UNITS.find((u) => u === params.unit);
  const [name, setName] = useState(known?.name ?? params.name ?? '');
  const [selected, setSelected] = useState<Product | null>(known);
  const [quantity, setQuantity] = useState(params.quantity ?? '1');
  const [unit, setUnit] = useState<Unit>(paramUnit ?? known?.defaultUnit ?? 'ud');
  const [zone, setZone] = useState<Zone>(known?.defaultZone ?? 'fridge');
  const [minStock, setMinStockText] = useState(
    known?.minStock ? String(known.minStock).replace('.', ',') : '',
  );
  const [expiresAt, setExpiresAt] = useState(
    known?.shelfLifeDays ? addDays(toDateString(new Date()), known.shelfLifeDays) : '',
  );
  const [errors, setErrors] = useState<Errors>({});

  const suggestions = useMemo(() => {
    if (selected && selected.name === name) return [];
    try {
      return searchProducts(db, name, 6);
    } catch {
      return [];
    }
  }, [name, selected]);

  const pick = (p: Product) => {
    setMinStockText(p.minStock ? String(p.minStock).replace('.', ',') : '');
    setSelected(p);
    setName(p.name);
    setUnit(p.defaultUnit);
    setZone(p.defaultZone);
    setExpiresAt(p.shelfLifeDays ? addDays(toDateString(new Date()), p.shelfLifeDays) : '');
  };

  const save = () => {
    const next: Errors = {};
    const qty = Number(quantity.replace(',', '.'));
    if (!name.trim()) next.name = t.add.errors.name;
    if (!(qty > 0) || !Number.isFinite(qty)) next.quantity = t.add.errors.quantity;
    const date = expiresAt.trim();
    if (date && !isValidDateString(date)) next.date = t.add.errors.date;
    const min = minStock.trim() ? Number(minStock.replace(',', '.')) : null;
    if (min !== null && !(min > 0)) next.quantity = t.add.errors.quantity;
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }
    try {
      const product =
        selected && selected.name === name
          ? selected
          : findOrCreateProduct(db, {
              name,
              defaultUnit: unit,
              defaultZone: zone,
              category: paramCategory,
              barcode,
            });
      if (barcode) attachBarcode(db, product.id, barcode);
      if (min !== null || selected?.minStock) setMinStock(db, product.id, min);
      addBatch(db, { productId: product.id, quantity: qty, unit, zone, expiresAt: date || null });
      void rescheduleExpiryNotifications();
      router.back();
    } catch {
      setErrors({ save: t.add.errors.save });
    }
  };

  const fieldStyle = [
    styles.input,
    { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement },
  ];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <ThemedText type="title" accessibilityRole="header">
            {t.add.title}
          </ThemedText>

          <View style={styles.field}>
            <ThemedText type="smallBold">{t.add.name}</ThemedText>
            <TextInput
              value={name}
              onChangeText={(v) => {
                setName(v);
                if (selected && selected.name !== v) setSelected(null);
              }}
              placeholder={t.add.namePlaceholder}
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel={t.add.name}
              autoCapitalize="sentences"
              style={fieldStyle}
            />
            {errors.name ? (
              <ThemedText accessibilityRole="alert">⚠ {errors.name}</ThemedText>
            ) : null}
            {suggestions.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => pick(p)}
                accessibilityRole="button"
                accessibilityLabel={p.name}
                style={[styles.suggestion, { borderColor: theme.border }]}>
                <ThemedText>{p.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t.categories[p.category]}
                </ThemedText>
              </Pressable>
            ))}
          </View>

          <View style={styles.field}>
            <ThemedText type="smallBold">{t.add.quantity}</ThemedText>
            <TextInput
              value={quantity}
              onChangeText={setQuantity}
              keyboardType="decimal-pad"
              accessibilityLabel={t.add.quantity}
              style={fieldStyle}
            />
            {errors.quantity ? (
              <ThemedText accessibilityRole="alert">⚠ {errors.quantity}</ThemedText>
            ) : null}
          </View>

          <View style={styles.field}>
            <ThemedText type="smallBold">{t.add.unit}</ThemedText>
            <View style={styles.chips}>
              {UNITS.map((u) => (
                <Chip key={u} label={t.units[u]} selected={unit === u} onPress={() => setUnit(u)} />
              ))}
            </View>
          </View>

          <View style={styles.field}>
            <ThemedText type="smallBold">{t.add.zone}</ThemedText>
            <View style={styles.chips}>
              {ZONES.map((z) => (
                <Chip key={z} label={t.zones[z]} selected={zone === z} onPress={() => setZone(z)} />
              ))}
            </View>
          </View>

          <View style={styles.field}>
            <ThemedText type="smallBold">{t.add.expiresAt}</ThemedText>
            <TextInput
              value={expiresAt}
              onChangeText={setExpiresAt}
              placeholder="2026-01-31"
              placeholderTextColor={theme.textSecondary}
              keyboardType="numbers-and-punctuation"
              accessibilityLabel={t.add.expiresAt}
              style={fieldStyle}
            />
            <ThemedText type="small" themeColor="textSecondary">
              {t.add.expiresHint}
            </ThemedText>
            {errors.date ? (
              <ThemedText accessibilityRole="alert">⚠ {errors.date}</ThemedText>
            ) : null}
          </View>

          <View style={styles.field}>
            <ThemedText type="smallBold">{t.add.minStock}</ThemedText>
            <TextInput
              value={minStock}
              onChangeText={setMinStockText}
              keyboardType="decimal-pad"
              accessibilityLabel={t.add.minStock}
              style={fieldStyle}
            />
          </View>

          {errors.save ? <ThemedText accessibilityRole="alert">⚠ {errors.save}</ThemedText> : null}

          <View style={styles.buttons}>
            <ActionButton label={t.add.cancel} onPress={() => router.back()} />
            <ActionButton label={t.add.save} variant="primary" onPress={save} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
  form: { padding: Spacing.four, gap: Spacing.three },
  field: { gap: Spacing.one },
  input: {
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  suggestion: {
    minHeight: MIN_TOUCH_TARGET,
    borderBottomWidth: 1,
    paddingVertical: Spacing.two,
    justifyContent: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.two },
});
