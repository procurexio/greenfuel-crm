import { androidBuild } from "@/features/releases/service";
import { report } from "@/lib/server/errors";
// The signed build. It needs the same personal link as the page and is never a public address.
export async function GET(request: Request) {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex",
  };
  try {
    const build = await androidBuild(
      new URL(request.url).searchParams.get("token"),
    );
    if (!build)
      return new Response("This link has expired. Ask for a new one.", {
        status: 404,
        headers,
      });
    return new Response(build.body, {
      headers: {
        ...headers,
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Length": String(build.size),
        "Content-Disposition": 'attachment; filename="' + build.name + '"',
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    report(error, "App download");
    return new Response("The download is not available now.", {
      status: 500,
      headers,
    });
  }
}
