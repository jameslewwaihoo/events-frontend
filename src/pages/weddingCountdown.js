export const secondsPerDay = 86_400;

export function remainingWeddingSeconds(start, now) {
  return Number.isFinite(start) ? Math.max(0, Math.floor((start - now) / 1000)) : null;
}

export function remainingWeddingDays(start, now) {
  const seconds = remainingWeddingSeconds(start, now);
  return seconds === null ? null : Math.floor(seconds / secondsPerDay);
}
