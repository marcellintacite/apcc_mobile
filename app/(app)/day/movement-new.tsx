import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';

import { Screen } from '@/components/ui/screen';
import { AppHeader } from '@/components/ui/app-header';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { GroupCard, GroupDivider } from '@/components/ui/group-card';
import { MoneyField } from '@/components/ui/money-field';
import { FormField } from '@/components/ui/form-field';
import { SummaryRow } from '@/components/ui/summary-row';
import { InfoBanner } from '@/components/ui/info-banner';
import { StickyFooter } from '@/components/ui/sticky-footer';
import { AppButton } from '@/components/ui/buttons';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { colors, layout, radius, type } from '@/lib/design/tokens';
import { formatMoney } from '@/lib/pos/format';
import { getErrorMessage, getPosErrorCode, POS_ERROR_CODES } from '@/lib/pos/errors';
import { MANUAL_MOVEMENT_OPTIONS } from '@/lib/pos/labels';
import { addAmounts, parseAmount, subtractAmounts, toDecimalString } from '@/lib/pos/money';
import type { ManualMovementType } from '@/lib/pos/types';
import { useCurrentCashSession } from '@/hooks/pos/queries';
import { useAddCashMovement } from '@/hooks/pos/mutations';

interface FormErrors {
  amount?: string;
  description?: string;
}

export default function NewMovementScreen() {
  const router = useRouter();
  const current = useCurrentCashSession();
  const addMovement = useAddCashMovement();

  const [type, setType] = useState<ManualMovementType>('EXPENSE');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState('');
  const [blocked, setBlocked] = useState(false);

  if (current.isLoading) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Nouveau mouvement" />
        <LoadingState />
      </Screen>
    );
  }

  if (current.isError) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Nouveau mouvement" />
        <ErrorState message={getErrorMessage(current.error)} onRetry={() => current.refetch()} />
      </Screen>
    );
  }

  const session = current.data?.session ?? null;

  if (!session || blocked) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Nouveau mouvement" />
        <EmptyState
          icon="cash-register"
          title="Aucune journée ouverte"
          description="Les mouvements de caisse ne sont possibles que pendant une journée ouverte."
          actionLabel="Voir la journée"
          onAction={() => router.dismissTo('/day')}
        />
      </Screen>
    );
  }

  const selected = MANUAL_MOVEMENT_OPTIONS.find((option) => option.value === type)!;
  const parsedAmount = parseAmount(amount);
  const previewAmount =
    parsedAmount !== null && parsedAmount >= 0
      ? selected.direction === 'IN'
        ? addAmounts(session.expectedCash, amount)
        : subtractAmounts(session.expectedCash, amount)
      : null;

  const validate = () => {
    const next: FormErrors = {};
    if (!amount.trim()) {
      next.amount = 'Saisissez le montant.';
    } else if (parsedAmount === null || parsedAmount <= 0) {
      next.amount = 'Le montant doit être supérieur à 0.';
    }
    if (!description.trim()) {
      next.description = 'La description est requise.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = () => {
    setFormError('');
    if (!validate()) return;
    addMovement.mutate(
      {
        sessionId: session.id,
        input: {
          type,
          amount: toDecimalString(amount) ?? '0.00',
          description: description.trim(),
        },
      },
      {
        onSuccess: () => {
          if (router.canGoBack()) router.back();
          else router.dismissTo('/day');
        },
        onError: (error) => {
          const code = getPosErrorCode(error);
          if (
            code === POS_ERROR_CODES.noOpenSession ||
            code === POS_ERROR_CODES.sessionClosed
          ) {
            setBlocked(true);
            return;
          }
          setFormError(getErrorMessage(error));
        },
      },
    );
  };

  return (
    <Screen
      scroll
      header={<AppHeader variant="compact" title="Nouveau mouvement" />}
      footer={
        <StickyFooter>
          <AppButton
            label="Enregistrer le mouvement"
            icon="content-save-outline"
            loading={addMovement.isPending}
            onPress={handleSubmit}
          />
        </StickyFooter>
      }
    >
      <SectionHeader title="Type de mouvement" />
      <GroupCard>
        {MANUAL_MOVEMENT_OPTIONS.map((option, index) => {
          const active = option.value === type;
          return (
            <View key={option.value}>
              {index > 0 ? <GroupDivider /> : null}
              <Pressable
                onPress={() => setType(option.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                accessibilityLabel={option.label}
                style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
              >
                <View style={[styles.optionIcon, active && styles.optionIconActive]}>
                  <MaterialCommunityIcons
                    name={option.icon as never}
                    size={20}
                    color={active ? colors.white : colors.brand}
                  />
                </View>
                <View style={styles.optionText}>
                  <Text style={styles.optionLabel}>{option.label}</Text>
                  <Text style={styles.optionDescription}>{option.description}</Text>
                </View>
                <MaterialCommunityIcons
                  name={active ? 'radiobox-marked' : 'radiobox-blank'}
                  size={22}
                  color={active ? colors.brand : colors.borderStrong}
                />
              </Pressable>
            </View>
          );
        })}
      </GroupCard>

      <SectionHeader title="Détails" />
      <Card style={styles.formCard}>
        <MoneyField
          label="Montant"
          required
          value={amount}
          onChangeText={(value) => {
            setAmount(value);
            if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
            if (formError) setFormError('');
          }}
          error={errors.amount}
        />
        <FormField
          label="Description"
          required
          value={description}
          onChangeText={(value) => {
            setDescription(value);
            if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }));
            if (formError) setFormError('');
          }}
          placeholder={
            type === 'EXPENSE'
              ? 'Ex. Achat fournitures'
              : type === 'REMITTANCE'
                ? 'Ex. Versement banque'
                : 'Précisez le motif'
          }
          error={errors.description}
          multiline
        />
      </Card>

      {previewAmount !== null ? (
        <Card style={styles.previewCard}>
          <SummaryRow
            label="Caisse théorique après opération"
            value={formatMoney(previewAmount)}
            emphasis="strong"
          />
        </Card>
      ) : null}

      {formError ? <InfoBanner tone="error" message={formError} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.md,
    paddingHorizontal: layout.md,
    paddingVertical: layout.md,
    minHeight: layout.touchTarget + 12,
  },
  optionPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIconActive: {
    backgroundColor: colors.brand,
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  optionLabel: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  optionDescription: {
    ...type.caption,
    color: colors.muted,
  },
  formCard: {
    gap: layout.lg,
  },
  previewCard: {
    marginTop: layout.lg,
  },
});
