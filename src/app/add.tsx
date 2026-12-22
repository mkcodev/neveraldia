import { useLocalSearchParams, useRouter } from 'expo-router';
import { eq } from 'drizzle-orm';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { Chip } from '@/components/chip';
import { Icon, ZONE_ICONS } from '@/components/icon';
import { ListGroup } from '@/components/list-group';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { db } from '@/db/client';
import { CATEGORIES, UNITS, ZONES, type Category, type Unit, type Zone } from '@/db/enums';
import { attachBarcode, findOrCreateProduct, searchProducts } from '@/db/repositories/products';
import { setMinStock } from '@/db/repositories/shopping';
import { addBatch } from '@/db/repositories/stock';
import { products as productsTable } from '@/db/schema';
import { usePalette, useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n/es';
import { addDays, isValidDateString, toDateString } from '@/lib/dates';
import { rescheduleExpiryNotifications } from '@/notifications';
import {
  MaxContentWidth,
  MIN_TOUCH_TARGET,
  PRESSED_OPACITY,
  Radius,
  ROW_MIN_HEIGHT,
  Spacing,
  Typography,
  tabularNums,
} from '@/theme';

type Product = typeof productsTable.$inferSelect;
type Errors = Partial<Record<'name' | 'quantity' | 'date' | 'save', string>>;

export default function AddProductScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { expiry } = usePalette();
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

  // Shown in the fixed footer so a failed submit is visible wherever the form is scrolled.
  const submitError = errors.save ?? (Object.keys(errors).length ? t.add.errors.review : null);

  const fieldStyle = (invalid?: boolean) => [
    styles.input,
    {
      color: theme.text,
      backgroundColor: theme.surface,
      borderColor: invalid ? expiry.expired.fg : theme.border,
      borderWidth: invalid ? 2 : 1,
    },
  ];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScreenHeader
          title={t.add.title}
          action={{ icon: 'close', accessibilityLabel: t.add.cancel, onPress: () => router.back() }}
        />
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <View style={styles.field}>
            <FieldLabel>{t.add.name}</FieldLabel>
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
              style={fieldStyle(!!errors.name)}
            />
            {errors.name ? <FieldError message={errors.name} /> : null}
            {suggestions.length ? (
              <View style={styles.suggestions}>
                <ThemedText type="overline" themeColor="textSecondary">
                  {t.add.suggestions}
                </ThemedText>
                <ListGroup>
                  {suggestions.map((p) => (
                    <Pressable
                      key={p.id}
                      onPress={() => pick(p)}
                      accessibilityRole="button"
                      accessibilityLabel={`${p.name}, ${t.categories[p.category]}`}
                      style={({ pressed }) => [
                        styles.suggestion,
                        { opacity: pressed ? PRESSED_OPACITY : 1 },
                      ]}>
                      <View style={styles.suggestionText}>
                        <ThemedText type="body" numberOfLines={1}>
                          {p.name}
                        </ThemedText>
                        <ThemedText type="meta" themeColor="textSecondary">
                          {t.categories[p.category]}
                        </ThemedText>
                      </View>
                      <Icon name="plus" size={20} color={theme.primary} />
                    </Pressable>
                  ))}
                </ListGroup>
              </View>
            ) : null}
          </View>

          <View style={styles.field}>
            <FieldLabel>{t.add.quantity}</FieldLabel>
            <TextInput
              value={quantity}
              onChangeText={setQuantity}
              keyboardType="decimal-pad"
              accessibilityLabel={t.add.quantity}
              style={[fieldStyle(!!errors.quantity), tabularNums]}
            />
            {errors.quantity ? <FieldError message={errors.quantity} /> : null}
          </View>

          <View style={styles.field}>
            <FieldLabel>{t.add.unit}</FieldLabel>
            <View style={styles.chips}>
              {UNITS.map((u) => (
                <Chip key={u} label={t.units[u]} selected={unit === u} onPress={() => setUnit(u)} />
              ))}
            </View>
          </View>

          <View style={styles.field}>
            <FieldLabel>{t.add.zone}</FieldLabel>
            <ZonePicker value={zone} onChange={setZone} />
          </View>

          <View style={styles.field}>
            <FieldLabel>{t.add.expiresAt}</FieldLabel>
            <TextInput
              value={expiresAt}
              onChangeText={setExpiresAt}
              placeholder={t.add.datePlaceholder}
              placeholderTextColor={theme.textSecondary}
              keyboardType="numbers-and-punctuation"
              accessibilityLabel={t.add.expiresAt}
              accessibilityHint={t.add.expiresHint}
              style={[fieldStyle(!!errors.date), tabularNums]}
            />
            <ThemedText type="meta" themeColor="textSecondary" style={styles.hint}>
              {t.add.expiresHint}
            </ThemedText>
            {errors.date ? <FieldError message={errors.date} /> : null}
          </View>

          <View style={styles.field}>
            <FieldLabel>{t.add.minStock}</FieldLabel>
            <TextInput
              value={minStock}
              onChangeText={setMinStockText}
              keyboardType="decimal-pad"
              accessibilityLabel={t.add.minStock}
              style={[fieldStyle(), tabularNums]}
            />
          </View>
        </ScrollView>

        <View
          style={[styles.footer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {submitError ? <FieldError message={submitError} /> : null}
          <View style={styles.actions}>
            <ActionButton label={t.add.cancel} onPress={() => router.back()} style={styles.grow} />
            <ActionButton
              label={t.add.save}
              variant="primary"
              icon="check"
              onPress={save}
              style={styles.growMore}
            />
          </View>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

function FieldLabel({ children }: { children: string }) {
  return (
    <ThemedText type="callout" style={styles.label}>
      {children}
    </ThemedText>
  );
}

/** Validation or save error: icon + text on the "expired" tint, announced as an alert. */
function FieldError({ message }: { message: string }) {
  const { expiry } = usePalette();
  const colors = expiry.expired;
  return (
    <View accessibilityRole="alert" style={[styles.error, { backgroundColor: colors.bg }]}>
      <Icon name="alert" size={18} color={colors.fg} />
      <ThemedText type="callout" style={[styles.errorText, { color: colors.fg }]}>
        {message}
      </ThemedText>
    </View>
  );
}

/** Zone radio group: name + icon on each option; selection shown by tint, border, check and weight. */
function ZonePicker({ value, onChange }: { value: Zone; onChange: (zone: Zone) => void }) {
  const theme = useTheme();
  const { zones } = usePalette();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t.add.zone} style={styles.zones}>
      {ZONES.map((z) => {
        const selected = z === value;
        const colors = zones[z];
        return (
          <Pressable
            key={z}
            onPress={() => onChange(z)}
            accessibilityRole="radio"
            accessibilityLabel={t.zones[z]}
            accessibilityState={{ selected, checked: selected }}
            style={({ pressed }) => [
              styles.zone,
              {
                backgroundColor: selected ? colors.tint : theme.surface,
                borderColor: selected ? colors.color : theme.border,
                borderWidth: selected ? 2 : 1,
                opacity: pressed ? PRESSED_OPACITY : 1,
              },
            ]}>
            <Icon name={selected ? 'check' : ZONE_ICONS[z]} size={20} color={colors.color} />
            <ThemedText
              type="meta"
              numberOfLines={1}
              style={{ fontWeight: selected ? '700' : '600' }}>
              {t.zones[z]}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
  form: {
    paddingHorizontal: Spacing.threeHalf,
    paddingBottom: Spacing.four,
    gap: Spacing.threeHalf,
  },
  field: { gap: Spacing.two },
  label: { fontWeight: '700' },
  hint: { fontWeight: '500' },
  input: {
    minHeight: 48,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.twoHalf + Spacing.half,
    ...Typography.body,
    fontWeight: '500',
  },
  suggestions: { gap: Spacing.one + Spacing.half, marginTop: Spacing.one },
  suggestion: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.twoHalf + Spacing.half,
  },
  suggestionText: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  zones: { flexDirection: 'row', gap: Spacing.two },
  zone: {
    flex: 1,
    minHeight: ROW_MIN_HEIGHT,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.one,
  },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.twoHalf,
    borderRadius: Radius.sm,
  },
  errorText: { flex: 1, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: Spacing.two },
  footer: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.threeHalf,
    paddingVertical: Spacing.twoHalf,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
  },
  grow: { flex: 1 },
  growMore: { flex: 1.3 },
});
