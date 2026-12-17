import type {
  ApiResponse,
  CatalogueRequestDto,
  CatalogueResponseDto,
  Language,
} from '@dentcore/contracts';
import { useQuery } from '@tanstack/react-query';
import { catalogueKey, publicApi } from '../../lib/api';

export function useCatalogue(language: Language) {
  return useQuery({
    queryKey: [...catalogueKey, language],
    queryFn: async ({ signal }) => {
      const params: CatalogueRequestDto = { language };
      const response = await publicApi.get<ApiResponse<CatalogueResponseDto>>('/catalogue', {
        params,
        signal,
      });
      return response.data.data;
    },
  });
}
