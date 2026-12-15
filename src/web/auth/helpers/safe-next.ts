// Only same-site paths: "//evil.com" and "/\evil.com" are treated by browsers as other hosts.
export const safeNext = (value: string | undefined): string =>
  value?.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : '/';
