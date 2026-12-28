import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import type { Params } from "@/features/admin/schemas";
import { cookieName } from "@/features/auth/server/config";
import { viewer } from "@/features/auth/server/viewer";
import { papers, type Paper } from "@/features/print/schemas";
import { paper } from "@/features/print/service";
import { PaperView } from "@/features/print/view";
type Props = {
  params: Promise<{ kind: string }>;
  searchParams: Promise<Params>;
};
async function load({ params, searchParams }: Props) {
  const { kind } = await params;
  if (!Object.hasOwn(papers, kind)) return null;
  const token = (await cookies()).get(cookieName)?.value ?? "";
  return paper(token, kind as Paper, (await searchParams).id).catch(() => null);
}
// The browser uses the page title as the PDF's file name.
export async function generateMetadata({ params, searchParams }: Props) {
  const data = await load({ params, searchParams });
  return {
    title: data ? papers[data.kind] + " " + data.c.reference : "GreenFuel CRM",
  };
}
export default async function Page(props: Props) {
  if (!(await viewer())) redirect("/login");
  const data = await load(props);
  if (!data) notFound();
  return <PaperView data={data} />;
}
