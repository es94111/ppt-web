import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { brandKitFromDeck } from "@/lib/brand";
import { canEditDeck, canManageDeck, canWriteDecks } from "@/lib/deck-access";
import { Editor } from "@/components/Editor";
import { joinSlidesToMarkdown } from "@/lib/slides";
import "@/app/editor.css";

export const dynamic = "force-dynamic";
export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { id } = await params;
  if (!canWriteDecks(session.user.role)) redirect(`/d/${id}`);
  const deck = await db.deck.findUnique({ where: { id }, include: { slides: { orderBy: { order: "asc" } }, collaborators: { where: { userId: session.user.id }, select: { role: true } }, tags: { include: { tag: true } } } });
  if (!deck) notFound();
  if (!canEditDeck(session.user, deck, deck.collaborators[0]?.role)) redirect("/dashboard");
  const canManage = canManageDeck(session.user, deck);
  const initialMarkdown = joinSlidesToMarkdown(deck.slides);
  return (
    <main>
      <Editor deck={{ id: deck.id, title: deck.title, description: deck.description, visibility: deck.visibility, hasPassword: !!deck.passwordHash, initialMarkdown, category: deck.category, tags: deck.tags.map((item) => item.tag.name), slides: deck.slides.map((slide) => ({ id: slide.id, order: slide.order })), canManage, brandKit: brandKitFromDeck(deck) }} />
    </main>
  );
}
