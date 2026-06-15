import React, { useEffect, useRef } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { useOfflineStore } from '@/store/offline-store';
import { salesService } from '@/services/sales.service';
import { View } from 'react-native';
import { Snackbar, Portal } from 'react-native-paper';

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { queue, updateSaleStatus, removeFromQueue } = useOfflineStore();
  const [syncMessage, setSyncMessage] = React.useState('');
  const isSyncing = useRef(false);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state: any) => {
      if (state.isConnected && state.isInternetReachable !== false) {
        attemptSync();
      }
    });

    return () => unsubscribe();
  }, [queue.length]); // Re-run effect if queue length changes while online

  const attemptSync = async () => {
    if (isSyncing.current || queue.length === 0) return;

    isSyncing.current = true;
    const pendingSales = queue.filter((s) => s.status === 'PENDING' || s.status === 'FAILED');

    if (pendingSales.length > 0) {
      setSyncMessage(`Synchronisation de ${pendingSales.length} ventes...`);
    }

    for (const sale of pendingSales) {
      try {
        updateSaleStatus(sale.id, 'SYNCING');
        
        await salesService.createRetailerSale({
          retailerId: sale.retailerId,
          customerName: sale.customerName,
          items: sale.items,
          paymentMethod: sale.paymentMethod as any,
          notes: sale.notes,
        });

        removeFromQueue(sale.id);
      } catch (error: any) {
        console.error(`[Sync] Failed to sync sale ${sale.id}:`, error);
        updateSaleStatus(sale.id, 'FAILED', error?.message || 'Erreur inconnue');
      }
    }

    isSyncing.current = false;
    
    // Check if we still have failed items
    const remaining = useOfflineStore.getState().queue.length;
    if (remaining === 0 && pendingSales.length > 0) {
      setSyncMessage('Toutes les ventes ont été synchronisées !');
      setTimeout(() => setSyncMessage(''), 3000);
    } else if (remaining > 0) {
      setSyncMessage(`${remaining} ventes n'ont pas pu être synchronisées.`);
    }
  };

  return (
    <>
      {children}
      <Portal>
        <PortalPlaceholder message={syncMessage} onDismiss={() => setSyncMessage('')} />
      </Portal>
    </>
  );
}

function PortalPlaceholder({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  if (!message) return null;
  return (
    <Snackbar
      visible={!!message}
      onDismiss={onDismiss}
      duration={4000}
      style={{ marginBottom: 90 }} // Above tabs
    >
      {message}
    </Snackbar>
  );
}
