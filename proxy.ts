import { NextResponse, type NextRequest } from "next/server";
import raw from "@/content/project";

// With Cache Components the page shell streams with a 200 before notFound() can run, so unknown
// URLs are rejected here, while the status can still be set. Every valid URL is known from config.
const valid = new Set(["/", ...raw.rooms.map((r) => `/floor/${r.floorId}/${r.id}`)]);

export function proxy(req: NextRequest) {
  if (!valid.has(req.nextUrl.pathname)) return NextResponse.rewrite(new URL("/_not-found", req.url), { status: 404 });
}

export const config = {
  // Pages only: skip API, the dev editor, Next internals, metadata images and any file with an extension.
  matcher: ["/((?!api/|dev/|_next/|opengraph-image|twitter-image|icon|apple-icon|.*\\.).*)"],
};
