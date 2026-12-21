import { redirect } from "next/navigation";
import { KovaFooter } from "@/components/KovaFooter";

export const metadata = {
  title: "Kova Storefronts",
  description: "Open a merchant storefront on Kova, or follow a shared listing link.",
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ merchant?: string }>;
}) {
  const { merchant } = await searchParams;
  const trimmed = merchant?.trim().toLowerCase();
  if (trimmed) redirect(`/store/${encodeURIComponent(trimmed)}`);

  return (
    <>
      <main id="main" className="storefront-main">
        <div className="container">
          <div className="empty-state" style={{ maxWidth: 560, margin: "48px auto" }}>
            <h1 className="display display--sm">Kova storefronts</h1>
            <p>Enter a merchant username to open their storefront, or follow a shared listing link.</p>
            <form method="get" role="search" style={{ display: "flex", gap: 8, marginTop: 16 }}>
              <input
                type="text"
                name="merchant"
                placeholder="Merchant username, e.g. amara"
                aria-label="Merchant username"
                autoComplete="off"
                required
                style={{ flex: 1, minHeight: 44, padding: "10px 14px", borderRadius: 10, border: "1px solid var(--line)" }}
              />
              <button className="btn btn--brand btn--sm" type="submit">
                Open storefront
              </button>
            </form>
          </div>
        </div>
      </main>
      <KovaFooter />
    </>
  );
}
