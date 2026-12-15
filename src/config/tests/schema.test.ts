import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeEnvIssues } from '../helpers.ts';
import { EnvSchema } from '../schema.ts';

const VALID = { PUBLIC_URL: 'http://localhost:3000', DESTINATIONS: '/media/movies' };

const problems = (env: Record<string, string | undefined>) => {
  const parsed = EnvSchema.safeParse(env);
  return parsed.success ? [] : describeEnvIssues(parsed.error, env);
};

test('reads destinations as a list of normalized absolute paths', () => {
  const parsed = EnvSchema.parse({
    ...VALID,
    DESTINATIONS: ' /media/movies/ , /media//tv,/media/a/../music,',
  });
  assert.deepEqual(parsed.DESTINATIONS, ['/media/movies', '/media/tv', '/media/music']);
});

test('names each missing variable as simply required', () => {
  assert.deepEqual(problems({}), ['ENV PUBLIC_URL: required', 'ENV DESTINATIONS: required']);
});

test('explains each invalid value in one line per variable', () => {
  assert.deepEqual(
    problems({
      ...VALID,
      PORT: '70000',
      LOG_LEVEL: 'loud',
      PUBLIC_URL: 'ftp://example.com',
      AUTH_ENABLED: 'yes please',
    }),
    [
      'ENV PORT: must be a port number from 1 to 65535',
      'ENV LOG_LEVEL: must be one of: fatal, error, warn, info, debug, trace, silent',
      'ENV PUBLIC_URL: must be an http(s) URL, e.g. https://mubble.example.com',
      'ENV AUTH_ENABLED: must be true or false',
    ],
  );
});

test('rejects empty, relative and repeated destinations', () => {
  assert.deepEqual(problems({ ...VALID, DESTINATIONS: ' , ' }), [
    'ENV DESTINATIONS: must list at least one folder',
  ]);
  assert.deepEqual(problems({ ...VALID, DESTINATIONS: '/media/movies,media/tv' }), [
    'ENV DESTINATIONS: every folder must be an absolute path, e.g. /media/movies',
  ]);
  assert.deepEqual(problems({ ...VALID, DESTINATIONS: '/media/movies,/media/movies/' }), [
    'ENV DESTINATIONS: lists the same folder twice',
  ]);
});

test('requires the admin login only when authentication is enabled', () => {
  assert.deepEqual(problems({ ...VALID, AUTH_ENABLED: 'true' }), [
    'ENV ADMIN_USERNAME: required when AUTH_ENABLED=true',
    'ENV ADMIN_PASSWORD_HASH: required when AUTH_ENABLED=true',
  ]);
  assert.deepEqual(problems({ ...VALID, AUTH_ENABLED: 'false' }), []);
});
