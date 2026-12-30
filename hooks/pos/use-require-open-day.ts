import { useRouter } from 'expo-router';
import { usePosContext } from './queries';

export function useRequireOpenDay() {
  const router = useRouter();
  const query = usePosContext();
  const session = query.data?.currentCashSession ?? null;

  const ensureOpenDay = () => {
    if (session) return true;
    router.push('/day/open');
    return false;
  };

  return {
    context: query.data,
    session,
    isOpen: session !== null,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    ensureOpenDay,
  };
}
