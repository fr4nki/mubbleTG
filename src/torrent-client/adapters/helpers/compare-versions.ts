export const compareVersions = (a: string, b: string): number => {
  const parse = (version: string) =>
    (version.split(/[-+]/, 1)[0] ?? '').split('.').map((part) => Number(part) || 0);
  const left = parse(a);
  const right = parse(b);

  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
};
