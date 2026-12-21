import { NextRequest, NextResponse } from "next/server";

/**
 * Merchant-subdomain routing:
 *   {username}.{ROOT}/                    -> /store/{username}
 *   {username}.{ROOT}/product/{slug}      -> /store/{username}/product/{slug}
 *   {username}.{ROOT}/app/continue?...    -> /app/continue?vendor={username}
 * Reserved/infrastructure labels never rewrite. The backend re-validates the
 * username authoritatively (reserved-name policy); this only decides routing.
 */
const RESERVED_LABELS = new Set([
  "www", "api", "api1", "api2", "app", "apps", "admin", "administrator",
  "support", "auth", "mail", "webmail", "minio", "console", "static",
  "assets", "staging", "dev", "development", "test", "testing", "kova",
  "kovadml", "kova-dml", "backend", "frontend", "web", "cdn", "docs",
  "dashboard", "login", "signup", "p", "store", "s", "root", "localhost",
  "internal", "system", "server", "gateway", "proxy", "dns", "ftp",
  "health", "status", "metrics", "webhook", "webhooks", "official",
]);

function rootDomain(): string {
  return (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "kovadml.com").toLowerCase().replace(/^www\./, "");
}

export function merchantLabelFromHost(host: string): string | null {
  const hostname = host.split(":")[0]?.toLowerCase() ?? "";
  const root = rootDomain();
  const suffix = `.${root}`;
  let label: string | null = null;
  if (hostname.endsWith(suffix)) {
    label = hostname.slice(0, -suffix.length);
  } else if (hostname.endsWith(".localhost")) {
    label = hostname.slice(0, -".localhost".length);
  }
  if (!label || label.includes(".") || RESERVED_LABELS.has(label)) return null;
  return label;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/store/") || pathname.startsWith("/_next") || pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const label = merchantLabelFromHost(host);
  if (!label) return NextResponse.next();

  const url = req.nextUrl.clone();
  if (pathname === "/") {
    url.pathname = `/store/${encodeURIComponent(label)}`;
    return NextResponse.rewrite(url);
  }
  if (pathname.startsWith("/product/")) {
    url.pathname = `/store/${encodeURIComponent(label)}${pathname}`;
    return NextResponse.rewrite(url);
  }
  if (pathname === "/app/continue" && !url.searchParams.has("vendor")) {
    url.searchParams.set("vendor", label);
    return NextResponse.rewrite(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brand/|listings/|demo/).*)"],
};
