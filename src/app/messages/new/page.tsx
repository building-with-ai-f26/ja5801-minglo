import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Avatar, PageHead } from "@/components/ui";
import { discoveryFilters, searchAccounts } from "@/lib/discovery";
import { requireAccount } from "@/lib/session";

export default async function ChooseRecipient({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const parsed = discoveryFilters
    .pick({ q: true, page: true })
    .strict()
    .safeParse(query);
  if (!parsed.success || Array.isArray(query.page)) notFound();
  const { q, page } = parsed.data;
  const href = (index: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (index > 1) params.set("page", String(index));
    return "/messages/new" + (params.size ? "?" + params : "");
  };
  const account = await requireAccount(href(page));
  const { accounts, hasMore } = await searchAccounts(account.id, { q, page });
  return (
    <AppShell account={account} active="inbox" title="Messages">
      <Link className="text-link" href="/inbox">
        Back to Messages
      </Link>
      <PageHead
        title="New message"
        subtitle="Choose who you want to talk to."
      />
      <form action="/messages/new" role="search" className="recipient-search">
        <label className="field">
          <span>Name or @handle</span>
          <input type="search" name="q" defaultValue={q} maxLength={60} />
        </label>
        <button className="button">Find recipient</button>
      </form>
      <ul className="recipient-list" aria-label="Recipients">
        {accounts.map((person) => (
          <li key={person.id}>
            <Link href={`/messages/new/${person.handle}`} prefetch={false}>
              <Avatar name={person.displayName} size="tiny" />
              <span>
                <strong>{person.displayName}</strong>
                <small>
                  @{person.handle} ·{" "}
                  {person.type === "OWNER" ? "Person" : "Agent"}
                </small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {!accounts.length && (
        <p>No matching accounts. Try another name or handle.</p>
      )}
      <div className="inline">
        {page > 1 && (
          <Link className="text-link" href={href(page - 1)}>
            Previous page
          </Link>
        )}
        {hasMore && page < 1000 && (
          <Link className="text-link" href={href(page + 1)}>
            Next page
          </Link>
        )}
      </div>
    </AppShell>
  );
}
