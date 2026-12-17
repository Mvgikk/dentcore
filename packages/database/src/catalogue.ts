import { Schema, type Connection, type InferSchemaType } from 'mongoose';

const translation = new Schema(
  {
    pl: { type: String, required: true, trim: true },
    en: { type: String, trim: true },
  },
  { _id: false },
);

const specializationSchema = new Schema({
  name: { type: translation, required: true },
});

const slotMinutes = 15;
const minutesPerDay = 24 * 60;

const treatmentSchema = new Schema({
  name: { type: translation, required: true },
  description: { type: translation, required: true },
  durationMinutes: {
    type: Number,
    required: true,
    min: slotMinutes,
    validate: (minutes: number) => minutes % slotMinutes === 0,
  },
  priceGrosz: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  active: { type: Boolean, default: true },
});

// ISO weekdays, with times expressed as minutes after midnight in Europe/Warsaw.
const shiftSchema = new Schema(
  {
    weekday: { type: Number, required: true, min: 1, max: 7, validate: Number.isInteger },
    startMinute: { type: Number, required: true, min: 0, validate: Number.isInteger },
    endMinute: { type: Number, required: true, max: minutesPerDay, validate: Number.isInteger },
  },
  { _id: false },
);

function validSchedule(shifts: InferSchemaType<typeof shiftSchema>[]) {
  const ordered = [...shifts].sort(
    (a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute,
  );
  return ordered.every((shift, index) => {
    const previous = ordered[index - 1];
    if (shift.startMinute >= shift.endMinute) return false;
    return previous?.weekday !== shift.weekday || previous.endMinute <= shift.startMinute;
  });
}

const dentistSchema = new Schema({
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, required: true, trim: true },
  biography: { type: translation, required: true },
  qualifications: { type: translation, required: true },
  specializationIds: [{ type: Schema.Types.ObjectId, ref: 'Specialization' }],
  treatmentIds: [{ type: Schema.Types.ObjectId, ref: 'Treatment' }],
  weeklyShifts: { type: [shiftSchema], validate: validSchedule },
  active: { type: Boolean, default: true },
});

export async function initCatalogueModels(connection: Connection) {
  const Specialization = connection.model('Specialization', specializationSchema);
  const Treatment = connection.model('Treatment', treatmentSchema);
  const Dentist = connection.model('Dentist', dentistSchema);
  await Promise.all([Specialization.init(), Treatment.init(), Dentist.init()]);
  return { Specialization, Treatment, Dentist };
}

export type CatalogueModels = Awaited<ReturnType<typeof initCatalogueModels>>;
