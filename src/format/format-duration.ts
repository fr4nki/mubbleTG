const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// Rough on purpose: it's an estimate, "12 min" or "2 h 5 min" reads better than seconds.
export const formatDuration = (seconds: number): string => {
  if (seconds < MINUTE) return '<1 min';
  if (seconds < HOUR) return `${Math.round(seconds / MINUTE)} min`;
  if (seconds < DAY) {
    const hours = Math.floor(seconds / HOUR);
    const minutes = Math.round((seconds % HOUR) / MINUTE);
    return minutes > 0 && minutes < 60 ? `${hours} h ${minutes} min` : `${hours} h`;
  }
  const days = Math.floor(seconds / DAY);
  const hours = Math.round((seconds % DAY) / HOUR);
  return hours > 0 && hours < 24 ? `${days} d ${hours} h` : `${days} d`;
};
