import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { areFriends } from "@/lib/friends";
import { canViewItem } from "@/lib/visibility";
import { isPosterUpload } from "@/lib/poster";

// GET /api/media/[id]/poster -> paties vartotojo įkeltas plakatas. Matomumas toks pat
// kaip įrašo (NFR-07): nematomas įrašas grąžina 404, o ne 403.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = await db.mediaItem.findUnique({
    where: { id },
    select: { userId: true, visibility: true, localPoster: true },
  });
  const notFound = () => new NextResponse(null, { status: 404 });
  if (!item?.localPoster || !isPosterUpload(item.localPoster)) return notFound();

  if (item.visibility !== "EVERYONE") {
    const user = await getCurrentUser();
    const friend = !!user && user.id !== item.userId && (await areFriends(user.id, item.userId));
    if (!canViewItem(item, user?.id ?? null, friend)) return notFound();
  }

  const [head, data] = item.localPoster.split(",", 2);
  return new NextResponse(Buffer.from(data, "base64"), {
    headers: {
      "Content-Type": head.slice("data:".length, head.indexOf(";")),
      "X-Content-Type-Options": "nosniff",
      // private: matomumas gali pasikeisti, todėl bendri proxy kopijos nelaiko.
      "Cache-Control": "private, max-age=3600",
    },
  });
}
