import type { CatalogueRequestDto, CatalogueResponseDto, Language } from '@dentcore/contracts';
import type { CatalogueModels } from '@dentcore/database';

function translate(field: { pl: string; en?: string | null }, language: Language) {
  return field[language] || field.pl;
}

function create(models: CatalogueModels) {
  async function getCatalogue({ language }: CatalogueRequestDto): Promise<CatalogueResponseDto> {
    const [dentists, treatments, specializations] = await Promise.all([
      models.Dentist.find({ active: true })
        .select('-weeklyShifts')
        .sort({ lastName: 1, _id: 1 })
        .lean(),
      models.Treatment.find({ active: true }).sort({ _id: 1 }).lean(),
      models.Specialization.find().lean(),
    ]);

    const specialties = new Map(
      specializations.map((item) => [item._id.toString(), translate(item.name, language)]),
    );
    const activeIds = new Set(treatments.map((treatment) => treatment._id.toString()));
    const availableDentists = dentists
      .map((dentist) => ({
        id: dentist._id.toString(),
        firstName: dentist.firstName,
        lastName: dentist.lastName,
        biography: translate(dentist.biography, language),
        qualifications: translate(dentist.qualifications, language),
        specializations: dentist.specializationIds
          .map((id) => specialties.get(id.toString()))
          .filter((name) => name !== undefined),
        treatmentIds: dentist.treatmentIds.map(String).filter((id) => activeIds.has(id)),
      }))
      .filter((dentist) => dentist.treatmentIds.length > 0);

    // Both selection paths must always have at least one valid second choice.
    const offeredIds = new Set(availableDentists.flatMap((dentist) => dentist.treatmentIds));
    return {
      dentists: availableDentists,
      treatments: treatments
        .filter((treatment) => offeredIds.has(treatment._id.toString()))
        .map((treatment) => ({
          id: treatment._id.toString(),
          name: translate(treatment.name, language),
          description: translate(treatment.description, language),
          durationMinutes: treatment.durationMinutes,
          priceGrosz: treatment.priceGrosz,
        })),
    };
  }

  return { getCatalogue };
}

const CatalogueService = { create };

export type CatalogueServiceInstance = ReturnType<typeof create>;
export default CatalogueService;
