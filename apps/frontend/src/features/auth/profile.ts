import { useQuery } from '@tanstack/react-query';
import { api, errorKey, profileKey } from '../../lib/api';

export type Profile = {
  firstName: string;
  lastName: string;
  email: string;
  emailVerified: boolean;
  role: 'patient' | 'administrator';
  language: 'pl' | 'en';
};

export function useProfile() {
  return useQuery({
    queryKey: profileKey,
    queryFn: async ({ signal }) => {
      try {
        const { data } = await api.get<{ data: Profile }>('/auth/me', { signal });
        return data.data;
      } catch (error) {
        if (errorKey(error) === 'UNAUTHORIZED') return null;
        throw error;
      }
    },
    refetchOnWindowFocus: (query) => !!query.state.data,
  });
}
