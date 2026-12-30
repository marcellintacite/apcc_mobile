import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { MoneyField } from '@/components/ui/money-field';
import { InfoBanner } from '@/components/ui/info-banner';
import { AppButton } from '@/components/ui/buttons';
import { colors, layout, type } from '@/lib/design/tokens';
import { formatMoney, formatQty, pluralizeUnit } from '@/lib/pos/format';
import { fromCents, multiplyAmount, parseAmount } from '@/lib/pos/money';

export interface QuantitySheetProps {
  productName: string;
  unit: string;
  listPrice: string;
  initialUnitPrice: string;
  stockQuantity: number;
  initialQuantity: number;
  onApply: (quantity: number, unitPrice: string) => void;
  onRemove: () => void;
  onCancel?: () => void;
}

function toPriceInput(decimal: string): string {
  return decimal.replace('.', ',');
}

export function QuantitySheet({
  productName,
  unit,
  listPrice,
  initialUnitPrice,
  stockQuantity,
  initialQuantity,
  onApply,
  onRemove,
  onCancel,
}: QuantitySheetProps) {
  const [quantity, setQuantity] = useState<number | null>(initialQuantity);
  const [priceInput, setPriceInput] = useState(() => toPriceInput(initialUnitPrice));
  const [quantityError, setQuantityError] = useState<string | null>(null);
  const [priceError, setPriceError] = useState<string | null>(null);

  useEffect(() => {
    setQuantity(initialQuantity);
    setPriceInput(toPriceInput(initialUnitPrice));
    setQuantityError(null);
    setPriceError(null);
  }, [initialQuantity, initialUnitPrice, productName]);

  const parsedPrice = parseAmount(priceInput);
  const priceCents =
    parsedPrice !== null && parsedPrice > 0 ? Math.round(parsedPrice * 100) : null;
  const effectivePrice = priceCents !== null ? fromCents(priceCents) : null;
  const priceChanged = effectivePrice !== null && effectivePrice !== listPrice;
  const lineTotal =
    effectivePrice !== null && quantity !== null && quantity > 0
      ? multiplyAmount(effectivePrice, Math.min(quantity, stockQuantity))
      : null;

  const handleChangeQuantity = (value: number | null) => {
    setQuantity(value);
    if (quantityError) setQuantityError(null);
  };

  const handleChangePrice = (value: string) => {
    setPriceInput(value);
    if (priceError) setPriceError(null);
  };

  const handleApply = () => {
    let ok = true;
    if (quantity === null) {
      setQuantityError('Saisissez une quantité.');
      ok = false;
    } else if (quantity > stockQuantity) {
      setQuantityError(
        `Il reste ${formatQty(stockQuantity)} ${pluralizeUnit(unit, stockQuantity)} en stock.`,
      );
      ok = false;
    }
    if (priceCents === null) {
      setPriceError('Saisissez un prix supérieur à 0.');
      ok = false;
    }
    if (!ok || quantity === null || effectivePrice === null) return;
    if (quantity <= 0) {
      onRemove();
      return;
    }
    onApply(quantity, effectivePrice);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.stock}>
        En stock : {formatQty(stockQuantity)} {pluralizeUnit(unit, stockQuantity)}
      </Text>

      <QuantityStepper
        value={quantity}
        onChange={handleChangeQuantity}
        min={0}
        max={stockQuantity}
        unit={unit}
      />

      <View style={styles.priceBlock}>
        <MoneyField
          label={`Prix unitaire (${unit})`}
          value={priceInput}
          onChangeText={handleChangePrice}
          error={priceError}
          helper={`Prix catalogue : ${formatMoney(listPrice)} / ${unit}`}
        />
        {priceChanged ? (
          <AppButton
            label="Rétablir le prix catalogue"
            variant="text"
            icon="restore"
            onPress={() => {
              setPriceInput(toPriceInput(listPrice));
              setPriceError(null);
            }}
            fullWidth={false}
          />
        ) : null}
      </View>

      {quantity !== null && quantity > 0 ? (
        <Text style={styles.lineTotal}>
          Total ligne : {lineTotal !== null ? formatMoney(lineTotal) : '—'}
        </Text>
      ) : null}

      {quantityError ? <InfoBanner tone="error" message={quantityError} /> : null}

      <View style={styles.actions}>
        {quantity === 0 ? (
          <AppButton
            label="Retirer du panier"
            variant="destructive"
            icon="trash-can-outline"
            onPress={onRemove}
          />
        ) : (
          <AppButton label="Appliquer" icon="check" onPress={handleApply} />
        )}
        {onCancel ? (
          <View style={styles.cancelWrap}>
            <AppButton label="Retour au panier" variant="text" onPress={onCancel} fullWidth={false} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: layout.lg,
    paddingBottom: layout.sm,
  },
  stock: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  priceBlock: {
    gap: layout.xs,
  },
  lineTotal: {
    ...type.label,
    color: colors.ink,
  },
  actions: {
    gap: layout.xs,
  },
  cancelWrap: {
    alignItems: 'center',
  },
});
