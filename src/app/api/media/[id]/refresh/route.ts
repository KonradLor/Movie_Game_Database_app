import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { refreshFromSource, ADULT_BLOCKED, NEED_KEYS, NO_SOURCE } from "@/lib/media-cache";
import { getCurrentUser } from "@/lib/current-user";

// POST /api/media/[id]/refresh -> priverstinai perparsiunta metaduomenis is TMDB / IGDB.
// Tik SAVO iraso (reikia prisijungti).
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Reikia prisijungti" }, { status: 401 });
  }
  const { id } = await params;
  const media = await db.mediaItem.findFirst({ where: { id, userId: user.id } });
  if (!media) {
    return NextResponse.json({ error: "Nerasta" }, { status: 404 });
  }

  try {
    await refreshFromSource(media, user);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const m = e instanceof Error ? e.message : "Nezinoma klaida";
    const status = m === ADULT_BLOCKED || m === NEED_KEYS ? 403 : m === NO_SOURCE ? 400 : 500;
    return NextResponse.json({ error: m }, { status });
  }
}
