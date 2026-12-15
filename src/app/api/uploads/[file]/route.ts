import fs from "fs";
import path from "path";
import { UPLOADS_DIR } from "../route";

// GET /api/uploads/[file] — stream an uploaded image (public, cacheable).
const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  // Strict single-segment filename — no traversal, no nested paths
  const safe = file.replace(/[^a-zA-Z0-9._-]/g, "");
  const ext = safe.split(".").pop()?.toLowerCase() ?? "";
  const mime = MIME_BY_EXT[ext];
  if (!safe || safe.includes("..") || !mime) return new Response("Not found", { status: 404 });
  try {
    const buf = await fs.promises.readFile(path.join(UPLOADS_DIR, safe));
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": mime,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
