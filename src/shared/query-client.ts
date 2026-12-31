import { QueryClient } from '@tanstack/react-query';
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // OFF has rate limits. Explicit user actions retry; focusing a tab never does.
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        gcTime: 30 * 60 * 1000,
        networkMode: 'offlineFirst',
      },
    },
  });
}
export const queryClient = createQueryClient();
