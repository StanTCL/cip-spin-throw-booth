import { loadStore, storeKind, type PhoneUnlock } from './store';

/**
 * Phone: tell the card database a card was unlocked here, so the wall can show how many cards
 * players unlock on their phones. Best effort: if there's no internet it's simply skipped
 * (the unlock itself is kept on the phone as always). Nothing personal is sent.
 */
export function logPhoneUnlock(kind: PhoneUnlock, roleId: number): void {
  if (storeKind() === 'none' || !(roleId >= 1 && roleId <= 25)) return;
  loadStore()
    .then((st) => st?.logUnlock(kind, roleId))
    .catch(() => {});
}
