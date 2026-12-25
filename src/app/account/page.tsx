import { redirect } from "next/navigation";
import { viewer } from "@/features/auth/server/viewer";
import { signOut } from "../login/actions";
const roles = {
  APPLICATION_ADMIN: "Application Administrator",
  PLANT_ADMIN: "Plant Admin",
  FIELD_ENGINEER: "Field Engineer",
  PLANT_TEAM: "Plant Team",
  BRC: "BRC",
};
export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{ retry?: string }>;
}) {
  const user = await viewer();
  if (!user) redirect("/login");
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <section className="w-full max-w-lg rounded-2xl border bg-white p-7 shadow-sm [overflow-wrap:anywhere]">
        <p className="font-semibold text-primary">GreenFuel CRM</p>
        <h1 className="mt-8 text-3xl font-semibold">{user.displayName}</h1>
        <ul className="my-6 divide-y">
          {user.grants.map((g) => (
            <li className="py-3" key={g.role + g.plantId}>
              {roles[g.role]} · {g.plantId ? g.plantName : "Global"}
            </li>
          ))}
        </ul>
        {(await searchParams).retry && (
          <p role="alert">Sign-out failed. Please try again.</p>
        )}
        <form action={signOut}>
          <button className="rounded-lg bg-primary px-6 py-3 font-semibold text-white">
            Sign out
          </button>
        </form>
      </section>
    </main>
  );
}
