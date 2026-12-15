import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SettingsRepository } from '../../../database/index.ts';
import { createHealthRoutes } from '../health.ts';

const settingsThat = (get: () => object) => ({ get }) as unknown as SettingsRepository;

test('answers ok while the database can be read', async () => {
  const app = createHealthRoutes(settingsThat(() => ({})));
  const response = await app.request('/health');
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'ok');
});

test('fails when the database cannot be read', async () => {
  const app = createHealthRoutes(
    settingsThat(() => {
      throw new Error('database is closed');
    }),
  );
  assert.equal((await app.request('/health')).status, 500);
});
