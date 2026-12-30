import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';

import { Screen } from '@/components/ui/screen';
import { AppHeader } from '@/components/ui/app-header';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { FormField } from '@/components/ui/form-field';
import { InfoBanner } from '@/components/ui/info-banner';
import { EmptyState } from '@/components/ui/state-views';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { StickyFooter } from '@/components/ui/sticky-footer';
import { AppButton } from '@/components/ui/buttons';
import {
  ProductPickerSheet,
  type ProductPickerSelection,
} from '@/components/pos/product-picker-sheet';
import { colors, layout, type } from '@/lib/design/tokens';
import { formatMoney } from '@/lib/pos/format';
import { getErrorMessage } from '@/lib/pos/errors';
import type { PosStockItem } from '@/lib/pos/types';
import { useCreatePurchaseRequest } from '@/hooks/pos/mutations';

export default function NewPurchaseRequestScreen() {
  const router = useRouter();
  const createRequest = useCreatePurchaseRequest();

  const [lines, setLines] = useState<ProductPickerSelection[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const handleSetQuantity = (product: PosStockItem, quantity: number | null) => {
    if (formError) setFormError('');
    setLines((prev) => {
      const exists = prev.some((line) => line.product.productId === product.productId);
      if (quantity === null || quantity <= 0) {
        return prev.filter((line) => line.product.productId !== product.productId);
      }
      if (exists) {
        return prev.map((line) =>
          line.product.productId === product.productId ? { product, quantity } : line,
        );
      }
      return [...prev, { product, quantity }];
    });
  };

  const handleRemove = (productId: string) => {
    setLines((prev) => prev.filter((line) => line.product.productId !== productId));
    if (formError) setFormError('');
  };

  const handleSubmit = () => {
    setFormError('');
    if (lines.length === 0) {
      setFormError('Ajoutez au moins un produit à la demande.');
      return;
    }
    if (lines.some((line) => line.quantity === null || line.quantity <= 0)) {
      setFormError('Saisissez une quantité pour chaque produit.');
      return;
    }
    createRequest.mutate(
      {
        items: lines.map((line) => ({
          productId: line.product.productId,
          quantity: String(line.quantity),
        })),
        notes: notes.trim() || undefined,
      },
      {
        onSuccess: () => {
          router.dismissTo('/stock?tab=requests&created=1');
        },
        onError: (error) => {
          setFormError(getErrorMessage(error));
        },
      },
    );
  };

  return (
    <Screen
      scroll
      header={<AppHeader variant="compact" title="Nouvelle demande" />}
      footer={
        <StickyFooter>
          <AppButton
            label="Envoyer la demande"
            icon="send-outline"
            loading={createRequest.isPending}
            disabled={lines.length === 0}
            onPress={handleSubmit}
          />
        </StickyFooter>
      }
    >
      <View style={styles.content}>
        <InfoBanner
          tone="info"
          message="Les quantités demandées ne sont pas encore disponibles à la vente."
        />

        <SectionHeader
          title="Produits demandés"
          caption={
            lines.length > 0
              ? `${lines.length} produit${lines.length > 1 ? 's' : ''}`
              : undefined
          }
          actionLabel="Ajouter"
          onAction={() => setPickerVisible(true)}
        />

        {lines.length === 0 ? (
          <EmptyState
            icon="package-variant-plus"
            title="Aucun produit"
            description="Ajoutez les produits à réapprovisionner auprès de la compagnie."
            actionLabel="Ajouter un produit"
            onAction={() => setPickerVisible(true)}
          />
        ) : (
          <View style={styles.lines}>
            {lines.map((line) => (
              <Card key={line.product.productId} style={styles.lineCard}>
                <View style={styles.lineHeader}>
                  <View style={styles.lineText}>
                    <Text style={styles.lineName}>{line.product.name}</Text>
                    <Text style={styles.lineCaption}>
                      {line.product.sku} · {formatMoney(line.product.price)} / {line.product.unit}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => handleRemove(line.product.productId)}
                    accessibilityRole="button"
                    accessibilityLabel={`Retirer ${line.product.name}`}
                    hitSlop={8}
                    style={styles.removeButton}
                  >
                    <MaterialCommunityIcons
                      name="trash-can-outline"
                      size={20}
                      color={colors.muted}
                    />
                  </Pressable>
                </View>
                <QuantityStepper
                  value={line.quantity}
                  onChange={(value) => handleSetQuantity(line.product, value)}
                  min={1}
                  unit={line.product.unit}
                />
              </Card>
            ))}
          </View>
        )}

        <SectionHeader title="Note" caption="Optionnel" />
        <FormField
          label="Note pour la compagnie"
          value={notes}
          onChangeText={(value) => {
            setNotes(value);
            if (formError) setFormError('');
          }}
          placeholder="Ex. : livraison prioritaire"
          multiline
        />

        {formError ? (
          <View style={styles.errorWrap}>
            <InfoBanner tone="error" message={formError} />
          </View>
        ) : null}
      </View>

      <ProductPickerSheet
        visible={pickerVisible}
        onDismiss={() => setPickerVisible(false)}
        selections={lines}
        onSetQuantity={handleSetQuantity}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: layout.lg,
  },
  lines: {
    gap: layout.sm,
  },
  lineCard: {
    gap: layout.sm,
  },
  lineHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: layout.sm,
  },
  lineText: {
    flex: 1,
    gap: 2,
  },
  lineName: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  lineCaption: {
    ...type.caption,
    color: colors.muted,
  },
  removeButton: {
    minWidth: layout.touchTarget,
    minHeight: layout.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -layout.sm,
    marginTop: -layout.sm,
  },
  errorWrap: {
    marginTop: layout.md,
  },
});
