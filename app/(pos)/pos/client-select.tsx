import React, { useState } from 'react';
import { View, FlatList, StyleSheet } from 'react-native';
import {
  Text,
  Searchbar,
  List,
  Button,
  ActivityIndicator,
  useTheme,
  Divider,
  FAB,
  Dialog,
  Portal,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';

import { clientsService } from '@/services/clients.service';
import { useCartStore } from '@/store/cart-store';
import type { Client } from '@/lib/types';

export default function ClientSelectScreen() {
  const theme = useTheme();
  const qc = useQueryClient();
  const { setClient } = useCartStore();

  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['clients', search],
    queryFn: () => clientsService.list({ search: search || undefined, limit: 50 }),
  });

  const clients = data?.clients ?? [];

  const createMutation = useMutation({
    mutationFn: () =>
      clientsService.create({
        name: newName,
        contact: { phone: newPhone },
        terms: 'CASH',
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['clients'] });
      pickClient(res.data.client);
      setShowCreate(false);
    },
  });

  const pickClient = (client: Client) => {
    setClient(client.id, client.name);
    router.back();
  };

  const pickAnonymous = () => {
    setClient(null as any, 'Client Comptant');
    router.back();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.colors.primary }]}>
        <Button
          icon="arrow-left"
          mode="text"
          textColor="#fff"
          onPress={() => router.back()}
        >
          Retour
        </Button>
        <Text variant="titleMedium" style={{ color: '#fff', fontWeight: '700' }}>
          Sélectionner un client
        </Text>
        <View style={{ width: 80 }} />
      </View>

      {/* Search */}
      <View style={{ padding: 12 }}>
        <Searchbar
          placeholder="Rechercher un client…"
          value={search}
          onChangeText={setSearch}
          iconColor={theme.colors.primary}
        />
      </View>

      {/* Default Quick Option: Client Comptant */}
      <View style={styles.quickSelectContainer}>
        <List.Item
          title="Client Comptant (Anonyme)"
          description="Vente directe sans compte client"
          left={(props) => (
            <List.Icon {...props} icon="account-cash-outline" color={theme.colors.primary} />
          )}
          right={(props) => (
            <List.Icon {...props} icon="chevron-right" />
          )}
          style={{ backgroundColor: theme.colors.surface, borderRadius: 12 }}
          onPress={pickAnonymous}
        />
      </View>

      <Divider style={{ marginVertical: 8 }} />

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={clients}
          style={{ flex: 1 }}
          keyExtractor={(c) => c.id}
          ItemSeparatorComponent={() => <Divider />}
          renderItem={({ item }) => (
            <List.Item
              title={item.name}
              description={item.contact?.phone ?? ''}
              left={(props) => (
                <List.Icon {...props} icon="account-outline" color={theme.colors.primary} />
              )}
              right={(props) => (
                <List.Icon {...props} icon="chevron-right" />
              )}
              onPress={() => pickClient(item)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Text style={{ color: theme.colors.onSurfaceVariant }}>
                Aucun client trouvé.
              </Text>
            </View>
          }
        />
      )}

      {/* FAB to create new client */}
      <FAB
        icon="plus"
        label="Nouveau client"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        color="#fff"
        onPress={() => setShowCreate(true)}
      />

      {/* Create client dialog */}
      <Portal>
        <Dialog visible={showCreate} onDismiss={() => setShowCreate(false)}>
          <Dialog.Title>Nouveau client</Dialog.Title>
          <Dialog.Content style={{ gap: 8 }}>
            <TextInput
              label="Nom du client *"
              value={newName}
              onChangeText={setNewName}
              mode="outlined"
            />
            <TextInput
              label="Téléphone"
              value={newPhone}
              onChangeText={setNewPhone}
              keyboardType="phone-pad"
              mode="outlined"
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setShowCreate(false)}>Annuler</Button>
            <Button
              mode="contained"
              onPress={() => createMutation.mutate()}
              loading={createMutation.isPending}
              disabled={!newName.trim() || createMutation.isPending}
            >
              Créer
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  quickSelectContainer: {
    paddingHorizontal: 12,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    minHeight: 200,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 16,
  },
});
