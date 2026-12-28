import Link from "next/link";
export function Tabs({
  label,
  items,
}: {
  label: string;
  items: { title: string; href: string; current: boolean }[];
}) {
  return (
    <nav
      aria-label={label}
      className="flex flex-wrap gap-x-6 border-b text-sm sm:text-base"
    >
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={i.current ? "page" : undefined}
          className="flex min-h-11 items-center border-b-2 border-transparent px-1 font-semibold text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground"
        >
          {i.title}
        </Link>
      ))}
    </nav>
  );
}
