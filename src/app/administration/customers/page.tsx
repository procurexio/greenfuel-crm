import { ContactPage } from "@/features/admin/components/contact-page";
import type { Params } from "@/features/admin/schemas";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  return <ContactPage type="customers" params={await searchParams} />;
}
