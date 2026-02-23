import { addMonths, addYears, isBefore, addDays, isAfter } from "date-fns";

export type HealthStatus = "healthy" | "due_soon" | "overdue";

export interface VaccineSchedule {
  fmd: Date | null;
  hs: Date | null;
  bq: Date | null;
  ppr: Date | null;
  rabies: Date | null;
}

export function calculateNextVaccinations(
  lastVaccinationDate: Date,
  animalType: string
): VaccineSchedule {
  const fmd = addMonths(lastVaccinationDate, 6);
  const hs = addMonths(lastVaccinationDate, 12);
  const bq = addMonths(lastVaccinationDate, 12);
  const ppr = ["Goat", "Sheep"].includes(animalType)
    ? addYears(lastVaccinationDate, 3)
    : null;
  const rabies = addMonths(lastVaccinationDate, 12);

  return { fmd, hs, bq, ppr, rabies };
}

export function calculateHealthStatus(nextVaccinations: {
  fmd?: string | null;
  hs?: string | null;
  bq?: string | null;
  ppr?: string | null;
  rabies?: string | null;
}): HealthStatus {
  const now = new Date();
  const soon = addDays(now, 7);
  
  const dates = [
    nextVaccinations.fmd,
    nextVaccinations.hs,
    nextVaccinations.bq,
    nextVaccinations.ppr,
    nextVaccinations.rabies,
  ]
    .filter(Boolean)
    .map((d) => new Date(d!));

  if (dates.some((d) => isBefore(d, now))) return "overdue";
  if (dates.some((d) => isBefore(d, soon))) return "due_soon";
  return "healthy";
}

export function generateAnimalId(): string {
  const ts = Date.now().toString().slice(-6);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `PL-${ts}${rand}`;
}

export const ANIMAL_TYPES = [
  "Cow", "Buffalo", "Goat", "Sheep", "Hen", "Pig", "Horse", "Camel"
] as const;

export const ANIMAL_EMOJIS: Record<string, string> = {
  Cow: "🐄",
  Buffalo: "🐃",
  Goat: "🐐",
  Sheep: "🐑",
  Hen: "🐔",
  Pig: "🐷",
  Horse: "🐴",
  Camel: "🐪",
};

export const VACCINE_NAMES: Record<string, string> = {
  fmd: "FMD (Foot & Mouth)",
  hs: "HS (Hemorrhagic Septicemia)",
  bq: "BQ (Black Quarter)",
  ppr: "PPR (Peste des Petits Ruminants)",
  rabies: "Rabies",
};
