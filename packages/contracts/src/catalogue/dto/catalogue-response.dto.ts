import type { DentistResponseDto } from './dentist-response.dto.ts';
import type { TreatmentResponseDto } from './treatment-response.dto.ts';

export interface CatalogueResponseDto {
  dentists: DentistResponseDto[];
  treatments: TreatmentResponseDto[];
}
