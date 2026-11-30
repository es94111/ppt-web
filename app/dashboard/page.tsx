import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { canEditDeck, canWriteDecks, isPasswordProtectedDeck, ownsDeck } from "@/lib/deck-access";
import { DeckManager } from "@/components/DeckManager";
import { DeckUpload } from "@/components/DeckUpload";

export const dynamic = "force-dynamic";
export default async function Dashboard() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!session.user.isActive) redirect("/login");
  const where = session.user.role === "ADMIN" ? {} : { OR: [{ ownerId: session.user.id }, { collaborators: { some: { userId: session.user.id } } }, { visibility: { in: ["PUBLIC" as const, "PASSWORD" as const, "AUTHENTICATED" as const] } }] };
  const decks = await db.deck.findMany({ where, include: { owner: { select: { name: true } }, collaborators: { where: { userId: session.user.id }, select: { role: true } }, _count: { select: { slides: true, viewLogs: true } }, slides: { orderBy: { order: "asc" }, take: 1, select: { content: true } } }, orderBy: { updatedAt: "desc" } });
  const canCreate = canWriteDecks(session.user.role);
  return (
    <main>
      <section className="container section">
        <div className={canCreate ? "dashboard-layout" : ""}>
          <div className="dashboard-main">
            <DeckManager decks={decks.map(({ passwordHash, collaborators, ...deck }) => {
              const isPasswordProtected = isPasswordProtectedDeck({ passwordHash, visibility: deck.visibility });
              return {
                ...deck,
                slides: ownsDeck(session.user, deck) || !isPasswordProtected ? deck.slides : [],
                isPasswordProtected,
                canEdit: canEditDeck(session.user, deck, collaborators[0]?.role),
              };
            })} canCreate={canCreate} userId={session.user.id} isAdmin={session.user.role === "ADMIN"} />
          </div>
          {canCreate && <DeckUpload />}
        </div>
      </section>
    </main>
  );
}
