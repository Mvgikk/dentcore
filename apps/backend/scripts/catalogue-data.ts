import type { CatalogueModels } from '@dentcore/database';

// Stable ObjectIds keep references intact when the sample data is loaded again.
const general = 'dc0100000000000000000001';
const prevention = 'dc0100000000000000000002';
const orthodontics = 'dc0100000000000000000003';
const surgery = 'dc0100000000000000000004';
const specializations = [
  { _id: general, name: { pl: 'Stomatologia zachowawcza', en: 'Restorative dentistry' } },
  { _id: prevention, name: { pl: 'Profilaktyka', en: 'Preventive care' } },
  { _id: orthodontics, name: { pl: 'Ortodoncja', en: 'Orthodontics' } },
  { _id: surgery, name: { pl: 'Chirurgia stomatologiczna', en: 'Oral surgery' } },
];

const checkUp = 'dc0200000000000000000001';
const cleaning = 'dc0200000000000000000002';
const filling = 'dc0200000000000000000003';
const braces = 'dc0200000000000000000004';
const extraction = 'dc0200000000000000000005';
const fluoride = 'dc0200000000000000000006';
const treatments = [
  {
    _id: checkUp,
    name: { pl: 'Przegląd stomatologiczny', en: 'Dental check-up' },
    description: {
      pl: 'Badanie zębów i dziąseł oraz omówienie planu leczenia.',
      en: 'A check of your teeth and gums followed by a discussion of your treatment plan.',
    },
    durationMinutes: 30,
    priceGrosz: 15_000,
  },
  {
    _id: cleaning,
    name: { pl: 'Higienizacja', en: 'Dental cleaning' },
    description: {
      pl: 'Usunięcie kamienia i osadu, piaskowanie oraz polerowanie zębów.',
      en: 'Scaling, air polishing and a final polish to remove tartar and surface stains.',
    },
    durationMinutes: 45,
    priceGrosz: 25_000,
  },
  {
    _id: filling,
    name: { pl: 'Wypełnienie kompozytowe', en: 'Composite filling' },
    description: {
      pl: 'Odbudowa jednego zęba materiałem dopasowanym do koloru szkliwa.',
      en: 'Restoration of a single tooth with a filling matched to your enamel.',
    },
    durationMinutes: 60,
    priceGrosz: 32_000,
  },
  {
    _id: braces,
    name: { pl: 'Konsultacja ortodontyczna', en: 'Orthodontic consultation' },
    description: {
      pl: 'Ocena zgryzu i omówienie możliwości leczenia aparatem lub nakładkami.',
      en: 'A bite assessment and a discussion of braces and clear aligners.',
    },
    durationMinutes: 45,
    priceGrosz: 22_000,
  },
  {
    _id: extraction,
    name: { pl: 'Usunięcie zęba', en: 'Tooth extraction' },
    description: {
      pl: 'Usunięcie jednego zęba w znieczuleniu miejscowym i zalecenia po zabiegu.',
      en: 'Removal of a single tooth under local anaesthetic, with aftercare advice.',
    },
    durationMinutes: 60,
    priceGrosz: 40_000,
  },
  {
    _id: fluoride,
    name: { pl: 'Fluoryzacja', en: 'Fluoride treatment' },
    // Intentionally untranslated to demonstrate per-field fallback.
    description: { pl: 'Nałożenie lakieru fluorkowego w celu wzmocnienia szkliwa.' },
    durationMinutes: 15,
    priceGrosz: 9_000,
  },
];

function shift(weekday: number, startHour: number, endHour: number) {
  return { weekday, startMinute: startHour * 60, endMinute: endHour * 60 };
}

const dentists = [
  {
    _id: 'dc0300000000000000000001',
    firstName: 'Lena',
    lastName: 'Bielska',
    biography: {
      pl: 'Pomaga dorosłym i dzieciom zadbać o zdrowe zęby podczas regularnych wizyt.',
      en: 'Helps adults and children care for their teeth through regular visits.',
    },
    qualifications: { pl: 'Lekarz dentysta', en: 'Dental surgeon' },
    specializationIds: [general, prevention],
    treatmentIds: [checkUp, cleaning, filling, fluoride],
    weeklyShifts: [
      shift(1, 8, 12),
      shift(1, 13, 17),
      shift(2, 9, 15),
      shift(4, 12, 19),
      shift(5, 8, 14),
    ],
  },
  {
    _id: 'dc0300000000000000000002',
    firstName: 'Marek',
    lastName: 'Kalinowski',
    biography: {
      pl: 'Zajmuje się odbudową zębów i zabiegami chirurgicznymi w znieczuleniu miejscowym.',
      en: 'Focuses on restoring damaged teeth and performing surgery under local anaesthetic.',
    },
    qualifications: {
      pl: 'Specjalista chirurgii stomatologicznej',
      en: 'Specialist in oral surgery',
    },
    specializationIds: [surgery, general],
    treatmentIds: [checkUp, filling, extraction],
    weeklyShifts: [shift(1, 12, 19), shift(3, 8, 16), shift(4, 8, 14), shift(5, 10, 17)],
  },
  {
    _id: 'dc0300000000000000000003',
    firstName: 'Julia',
    lastName: 'Wolska',
    biography: {
      pl: 'Prowadzi leczenie ortodontyczne młodzieży i dorosłych oraz uczy higieny z aparatem.',
      en: 'Treats teens and adults and teaches patients how to care for teeth with braces.',
    },
    qualifications: { pl: 'Specjalistka ortodoncji', en: 'Specialist in orthodontics' },
    specializationIds: [orthodontics, prevention],
    treatmentIds: [cleaning, braces, fluoride],
    weeklyShifts: [shift(2, 12, 19), shift(3, 9, 13), shift(3, 14, 18), shift(5, 8, 15)],
  },
];

export async function seedCatalogue(models: CatalogueModels) {
  const options = { upsert: true, runValidators: true };
  for (const item of specializations) {
    await models.Specialization.updateOne({ _id: item._id }, { $setOnInsert: item }, options);
  }
  for (const item of treatments) {
    await models.Treatment.updateOne({ _id: item._id }, { $setOnInsert: item }, options);
  }
  for (const item of dentists) {
    await models.Dentist.updateOne({ _id: item._id }, { $setOnInsert: item }, options);
  }
}
