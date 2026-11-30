import type { NextRequest } from "next/server";
import { recordDeckView } from "@/lib/view-logs";

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;
  return recordDeckView(request, id, token);
}
