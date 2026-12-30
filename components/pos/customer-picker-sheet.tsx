import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { SearchField } from '@/components/ui/search-field';
import { FormField } from '@/components/ui/form-field';
import { InfoBanner } from '@/components/ui/info-banner';
import { MoneyText } from '@/components/ui/money-text';
import { SkeletonList } from '@/components/ui/skeleton';
import { AppButton } from '@/components/ui/buttons';
import { colors, layout, radius, type } from '@/lib/design/tokens';
import { getErrorMessage, getPosErrorCode, POS_ERROR_CODES } from '@/lib/pos/errors';
import { parseAmount } from '@/lib/pos/money';
import type { DepotCustomer } from '@/lib/pos/types';
import { useCustomers } from '@/hooks/pos/queries';
import { useCreateCustomer } from '@/hooks/pos/mutations';
import { useDebouncedValue } from '@/hooks/use-debounced-value';

interface CustomerPickerSheetProps {
  visible: boolean;
  onDismiss: () => void;
  selectedCustomerId?: string | null;
  onSelect: (customer: DepotCustomer) => void;
}

interface FormErrors {
  name?: string;
  phone?: string;
}

export function CustomerPickerSheet({
  visible,
  onDismiss,
  selectedCustomerId,
  onSelect,
}: CustomerPickerSheetProps) {
  const [mode, setMode] = useState<'list' | 'create'>('list');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);
  const customers = useCustomers(debouncedSearch);
  const createCustomer = useCreateCustomer();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!visible) {
      setMode('list');
      setSearch('');
      setName('');
      setPhone('');
      setAddress('');
      setErrors({});
      setFormError('');
    }
  }, [visible]);

  const validate = () => {
    const next: FormErrors = {};
    if (!name.trim()) next.name = 'Le nom est requis.';
    if (!phone.trim()) next.phone = 'Le téléphone est requis.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleCreate = () => {
    setFormError('');
    if (!validate()) return;
    createCustomer.mutate(
      {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim() || undefined,
      },
      {
        onSuccess: (customer) => {
          onSelect(customer);
          onDismiss();
        },
        onError: (error) => {
          if (getPosErrorCode(error) === POS_ERROR_CODES.duplicateRecord) {
            setErrors((prev) => ({
              ...prev,
              phone: 'Un client avec ce numéro existe déjà dans ce dépôt.',
            }));
            return;
          }
          setFormError(getErrorMessage(error));
        },
      },
    );
  };

  const renderList = () => {
    if (customers.isLoading) return <SkeletonList rows={3} />;
    if (customers.isError) {
      return (
        <InfoBanner
          tone="error"
          message={getErrorMessage(customers.error)}
          actionLabel="Réessayer"
          onAction={() => customers.refetch()}
        />
      );
    }
    const items = customers.data?.items ?? [];
    if (items.length === 0) {
      return (
        <View style={styles.empty}>
          <MaterialCommunityIcons
            name="account-group-outline"
            size={28}
            color={colors.brand}
          />
          <Text style={styles.emptyTitle}>
            {search.trim() ? 'Aucun client trouvé' : 'Aucun client dans ce dépôt'}
          </Text>
          <Text style={styles.emptyBody}>
            {search.trim()
              ? 'Essayez un autre nom ou créez un nouveau client.'
              : 'Créez un client pour enregistrer une vente à crédit.'}
          </Text>
        </View>
      );
    }
    return (
      <View>
        {items.map((customer, index) => {
          const isSelected = customer.id === selectedCustomerId;
          const hasBalance = (parseAmount(customer.outstandingBalance) ?? 0) > 0;
          return (
            <View key={customer.id}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <Pressable
                onPress={() => {
                  onSelect(customer);
                  onDismiss();
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={customer.name}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {customer.name}
                  </Text>
                  {customer.phone ? (
                    <Text style={styles.rowSubtitle} numberOfLines={1}>
                      {customer.phone}
                    </Text>
                  ) : null}
                  {hasBalance ? (
                    <View style={styles.balanceRow}>
                      <Text style={styles.rowSubtitle}>Solde dû</Text>
                      <MoneyText
                        amount={customer.outstandingBalance}
                        currency={customer.currency}
                        size="sm"
                        tone="warning"
                      />
                    </View>
                  ) : null}
                </View>
                <MaterialCommunityIcons
                  name={isSelected ? 'check-circle' : 'circle-outline'}
                  size={22}
                  color={isSelected ? colors.brand : colors.borderStrong}
                />
              </Pressable>
            </View>
          );
        })}
      </View>
    );
  };

  const renderCreate = () => (
    <View style={styles.form}>
      <FormField
        label="Nom"
        required
        value={name}
        onChangeText={(value) => {
          setName(value);
          if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
          if (formError) setFormError('');
        }}
        placeholder="Nom du client"
        autoCapitalize="words"
        error={errors.name}
      />
      <FormField
        label="Téléphone"
        required
        value={phone}
        onChangeText={(value) => {
          setPhone(value);
          if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
          if (formError) setFormError('');
        }}
        placeholder="+243 8XX XXX XXX"
        keyboardType="phone-pad"
        error={errors.phone}
      />
      <FormField
        label="Adresse"
        value={address}
        onChangeText={setAddress}
        placeholder="Adresse (optionnel)"
        multiline
      />
      <InfoBanner tone="info" message="Ce client sera privé à ce dépôt." />
      {formError ? <InfoBanner tone="error" message={formError} /> : null}
    </View>
  );

  return (
    <BottomSheet
      visible={visible}
      onDismiss={onDismiss}
      title={mode === 'create' ? 'Nouveau client' : 'Sélectionner un client'}
      scroll
      footer={
        mode === 'list' ? (
          <AppButton
            label="Créer un client"
            variant="secondary"
            icon="account-plus-outline"
            onPress={() => setMode('create')}
          />
        ) : (
          <View style={styles.createFooter}>
            <AppButton
              label="Créer et sélectionner"
              icon="account-plus-outline"
              loading={createCustomer.isPending}
              onPress={handleCreate}
            />
            <AppButton
              label="Retour à la liste"
              variant="text"
              onPress={() => setMode('list')}
              fullWidth={false}
            />
          </View>
        )
      }
    >
      {mode === 'list' ? (
        <>
          <View style={styles.searchWrap}>
            <SearchField
              value={search}
              onChangeText={setSearch}
              placeholder="Rechercher un client…"
            />
          </View>
          {renderList()}
        </>
      ) : (
        renderCreate()
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    marginBottom: layout.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.md,
    minHeight: layout.touchTarget + 12,
    paddingVertical: layout.md,
    paddingHorizontal: layout.xs,
    borderRadius: radius.control,
  },
  rowPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  rowSubtitle: {
    ...type.caption,
    color: colors.muted,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.xs,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginLeft: layout.xs,
  },
  empty: {
    alignItems: 'center',
    gap: layout.sm,
    paddingVertical: layout['2xl'],
    paddingHorizontal: layout.lg,
  },
  emptyTitle: {
    ...type.bodyStrong,
    color: colors.ink,
    textAlign: 'center',
  },
  emptyBody: {
    ...type.body,
    color: colors.muted,
    textAlign: 'center',
  },
  form: {
    gap: layout.lg,
    paddingBottom: layout.sm,
  },
  createFooter: {
    gap: layout.xs,
    alignItems: 'center',
  },
});
