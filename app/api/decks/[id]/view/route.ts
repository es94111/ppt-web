import type { NextRequest } from "next/server";
import { recordDeckView } from "@/lib/view-logs";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return recordDeckView(request, id);
}
