import { expect, it } from "vitest";
import { canEditDeck, canManageDeck, isPasswordProtectedDeck, ownsDeck } from "./deck-access";

const deck = { ownerId: "fixture-owner" };

it("keeps ownership after demotion while removing deck write permissions", () => {
  const owner = { id: deck.ownerId, role: "GUEST" };
  const collaborator = { id: "fixture-editor", role: "GUEST" };
  expect(ownsDeck(owner, deck)).toBe(true);
  expect(canManageDeck(owner, deck)).toBe(false);
  expect(canEditDeck(owner, deck)).toBe(false);
  expect(canEditDeck(collaborator, deck, "EDITOR")).toBe(false);
});

it("distinguishes editor permissions from management permissions", () => {
  const collaborator = { id: "fixture-editor", role: "USER" };
  const owner = { id: deck.ownerId, role: "USER" };
  const admin = { id: "fixture-admin", role: "ADMIN" };
  expect(canEditDeck(collaborator, deck, "EDITOR")).toBe(true);
  expect(canEditDeck(collaborator, deck, "VIEWER")).toBe(false);
  expect(canManageDeck(collaborator, deck)).toBe(false);
  expect(canManageDeck(owner, deck)).toBe(true);
  expect(canManageDeck(admin, deck)).toBe(true);
});

it("recognizes current and legacy protected covers", () => {
  expect(isPasswordProtectedDeck({ visibility: "PUBLIC", passwordHash: "fixture-digest" })).toBe(true);
  expect(isPasswordProtectedDeck({ visibility: "PASSWORD", passwordHash: null })).toBe(true);
  expect(isPasswordProtectedDeck({ visibility: "PUBLIC", passwordHash: null })).toBe(false);
});
