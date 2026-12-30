import { useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Screen } from '@/components/ui/screen';
import { AppHeader } from '@/components/ui/app-header';
import { Card } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { InfoBanner } from '@/components/ui/info-banner';
import { StickyFooter } from '@/components/ui/sticky-footer';
import { AppButton } from '@/components/ui/buttons';
import { layout } from '@/lib/design/tokens';
import { getErrorMessage, getPosErrorCode, POS_ERROR_CODES } from '@/lib/pos/errors';
import { useCreateCustomer } from '@/hooks/pos/mutations';

interface FormErrors {
  name?: string;
  phone?: string;
}

export default function NewCustomerScreen() {
  const router = useRouter();
  const createCustomer = useCreateCustomer();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState('');

  const validate = () => {
    const next: FormErrors = {};
    if (!name.trim()) next.name = 'Le nom est requis.';
    if (!phone.trim()) next.phone = 'Le téléphone est requis.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = () => {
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
          router.replace(`/customers/${customer.id}`);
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

  return (
    <Screen
      scroll
      header={<AppHeader variant="compact" title="Nouveau client" />}
      footer={
        <StickyFooter>
          <AppButton
            label="Créer le client"
            icon="account-plus-outline"
            loading={createCustomer.isPending}
            onPress={handleSubmit}
          />
        </StickyFooter>
      }
    >
      <Card style={styles.card}>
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
          autoComplete="tel"
          error={errors.phone}
        />
        <FormField
          label="Adresse"
          value={address}
          onChangeText={setAddress}
          placeholder="Adresse (optionnel)"
          multiline
        />
      </Card>

      <InfoBanner
        tone="info"
        message="Ce client est privé à ce dépôt. Il n’apparaît pas chez les autres dépôts."
      />

      {formError ? <InfoBanner tone="error" message={formError} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: layout.lg,
    marginBottom: layout.lg,
  },
});
