import { paperPage } from "@/features/print/page";
import { papers, type Paper } from "@/features/print/schemas";
import { paper } from "@/features/print/service";
import { Missing, read } from "@/lib/server/api";
export function GET(
  request: Request,
  { params }: { params: Promise<{ kind: string; id: string }> },
) {
  return read(request, async ({ token }) => {
    const { kind, id } = await params;
    if (!Object.hasOwn(papers, kind)) throw new Missing();
    return paperPage(await paper(token, kind as Paper, id));
  });
}
