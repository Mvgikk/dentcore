import type { ApiResponse, UserProfileResponseDto } from '@dentcore/contracts';
import { useQuery } from '@tanstack/react-query';
import { api, errorKey, profileKey } from '../../lib/api';

export function useProfile() {
  return useQuery({
    queryKey: profileKey,
    queryFn: async ({ signal }) => {
      try {
        const { data } = await api.get<ApiResponse<UserProfileResponseDto>>('/users/me', {
          signal,
        });
        return data.data;
      } catch (error) {
        if (errorKey(error) === 'UNAUTHORIZED') return null;
        throw error;
      }
    },
    refetchOnWindowFocus: (query) => !!query.state.data,
  });
}
