const UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];

// Binary steps (1 KB = 1024 B) like most file tools; one decimal only below 10, "1.2 TB", "15 GB".
export const formatBytes = (bytes: number): string => {
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = unit > 0 && value < 10 ? value.toFixed(1).replace(/\.0$/, '') : Math.round(value);
  return `${rounded} ${UNITS[unit]}`;
};
