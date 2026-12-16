import { MOVE_MENU_TTL_MS } from './constants.ts';
import type { MoveMenus } from './types.ts';

// Torrents whose message shows the Move folder buttons right now. The completion notifier edits that
// message with its progress, which would put the single Move button back in the middle of a choice.
// Kept in memory only: after a restart the worst case is one reset menu.
export const createMoveMenus = (now: () => number = Date.now): MoveMenus => {
  const openedAt = new Map<string, number>();
  return {
    open: (hash) => {
      openedAt.set(hash, now());
    },
    close: (hash) => {
      openedAt.delete(hash);
    },
    // A menu left alone for a while is treated as abandoned, so progress updates resume.
    isOpen: (hash) => {
      const opened = openedAt.get(hash);
      if (opened === undefined) return false;
      if (now() - opened < MOVE_MENU_TTL_MS) return true;
      openedAt.delete(hash);
      return false;
    },
  };
};
