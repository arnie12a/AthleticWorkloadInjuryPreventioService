
export type DistanceUnit = "mi" | "km";

const METERS_PER_MILE = 1609.344;
const METERS_PER_KM = 1000;

export function convertDistance(
  meters: number,
  unit: DistanceUnit
): number {
  return meters / (
    unit === "mi" ? METERS_PER_MILE : METERS_PER_KM
  );
}

export function formatDistance(
  meters: number | null | undefined,
  unit: DistanceUnit,
  decimals = 2
): string {
  if (meters == null || !Number.isFinite(meters)) {
    return "N/A";
  }

  return `${convertDistance(meters, unit).toFixed(decimals)} ${unit}`;
}

export function formatSpeed(
  metersPerSecond: number | null | undefined,
  unit: DistanceUnit
): string {
  if (
    metersPerSecond == null ||
    !Number.isFinite(metersPerSecond)
  ) {
    return "N/A";
  }

  const speed =
    metersPerSecond *
    (unit === "mi" ? 2.2369362921 : 3.6);

  return `${speed.toFixed(2)} ${unit}/h`;
}

export function formatPace(
  metersPerSecond: number | null | undefined,
  unit: DistanceUnit
): string {
  if (
    metersPerSecond == null ||
    !Number.isFinite(metersPerSecond) ||
    metersPerSecond <= 0
  ) {
    return "N/A";
  }

  const metersPerUnit =
    unit === "mi" ? METERS_PER_MILE : METERS_PER_KM;

  const totalSeconds = Math.round(
    metersPerUnit / metersPerSecond
  );

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, "0")} /${unit}`;
}
