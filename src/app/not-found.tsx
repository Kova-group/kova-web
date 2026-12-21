import Image from "next/image";
import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="state-page">
      <div className="state-card">
        <Image
          src="/brand/kova-logo-main.svg"
          alt="Kova"
          width={140}
          height={32}
          priority
          className="state-logo"
        />
        <div className="notfound-num" aria-hidden="true">
          404
        </div>
        <h1>This shelf is empty</h1>
        <p>
          We couldn&apos;t find that storefront or listing — it may have moved or been
          taken down. Check the link, try a merchant username, or head back to Kova.
        </p>
        <form method="get" role="search" className="state-search">
          <input
            type="text"
            name="merchant"
            placeholder="Merchant username, e.g. amara"
            aria-label="Merchant username"
            autoComplete="off"
            required
          />
          <button className="btn btn--brand" type="submit">
            Open storefront
          </button>
        </form>
        <div className="state-actions">
          <Link className="btn btn--brand" href="/">
            Browse storefronts
          </Link>
          <a className="btn btn--outline" href="https://www.kovadml.com/">
            Return to Kova
          </a>
        </div>
      </div>
    </main>
  );
}
