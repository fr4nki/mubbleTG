import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOVE_MENU_TTL_MS } from '../constants.ts';
import { createMoveMenus } from '../move-menus.ts';

const HASH = 'c12fe1c06bba254a9dc9f519b335aa7c1367a88a';

test('a Move menu counts as open until it is closed or left alone too long', () => {
  let now = 0;
  const menus = createMoveMenus(() => now);
  assert.equal(menus.isOpen(HASH), false);

  menus.open(HASH);
  assert.equal(menus.isOpen(HASH), true);
  menus.close(HASH);
  assert.equal(menus.isOpen(HASH), false);

  menus.open(HASH);
  now = MOVE_MENU_TTL_MS;
  assert.equal(menus.isOpen(HASH), false);
});
