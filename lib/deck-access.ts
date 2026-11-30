type Actor = { id: string; role: string };
type OwnedDeck = { ownerId: string };

export function canWriteDecks(role: string) {
  return role === "ADMIN" || role === "USER";
}

export function ownsDeck(user: Actor, deck: OwnedDeck) {
  return user.role === "ADMIN" || deck.ownerId === user.id;
}

export function canManageDeck(user: Actor, deck: OwnedDeck) {
  return canWriteDecks(user.role) && ownsDeck(user, deck);
}

export function canEditDeck(user: Actor, deck: OwnedDeck, collaboratorRole?: string) {
  return canWriteDecks(user.role) && (ownsDeck(user, deck) || collaboratorRole === "EDITOR");
}

export function isPasswordProtectedDeck(deck: { passwordHash: string | null; visibility: string }) {
  return Boolean(deck.passwordHash) || deck.visibility === "PASSWORD";
}
