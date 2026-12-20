import { isSafeShareId } from "@/lib/share";
import { parseShowroomCategorySegment } from "@/lib/share/navigation";

export const MERCHANT_SUBDOMAIN_ROOT = "kovadml.com";
export const MERCHANT_SUBDOMAIN_ROUTE = "/merchant-site";

/**
 * Mirrors the single source of truth in kova-backend `src/shared/storefront.ts`
 * (`RESERVED_USERNAME_CATEGORIES`). Reserved names are matched after NFKC
 * normalization, trimming and lowercasing.
 */
export const RESERVED_USERNAME_CATEGORIES = {
  infrastructure: [
    "www", "www1", "www2", "www3", "root", "localhost", "local", "internal",
    "intranet", "system", "server", "gateway", "proxy", "cdn", "dns", "ns",
    "ns1", "ns2", "ns3", "mx", "mx1", "mail", "webmail", "smtp", "imap", "pop",
    "ftp", "sftp", "ssh", "vpn", "hostmaster", "postmaster", "webmaster",
    "minio",
  ],
  applicationApi: [
    "api", "api1", "api2", "app", "apps", "web", "webapp", "backend",
    "frontend", "graphql", "rpc", "webhook", "webhooks", "socket", "ws",
    "wss", "developer", "developers", "docs", "documentation", "swagger",
    "sandbox", "debug", "metrics", "health", "status",
  ],
  authenticationIdentity: [
    "auth", "oauth", "oauth2", "sso", "login", "signin", "sign-in", "logout",
    "signout", "signup", "sign-up", "register", "registration", "account",
    "accounts", "user", "users", "profile", "profiles", "session", "sessions",
    "token", "tokens", "password", "reset", "verify", "verification", "mfa",
    "otp", "credentials", "identity",
  ],
  administrationManagement: [
    "admin", "admin1", "admin2", "administrator", "admins", "superadmin",
    "super-admin", "sysadmin", "dashboard", "console", "panel", "control",
    "control-panel", "manage", "management", "settings", "config",
    "configuration", "billing", "checkout", "cart", "orders", "payments",
    "payment", "transactions", "wallet", "wallets", "analytics", "reports",
    "finance", "backoffice", "workspace", "moderation", "audit", "compliance",
  ],
  supportCommunications: [
    "support", "help", "helpdesk", "contact", "about", "info", "feedback",
    "security", "privacy", "legal", "terms", "abuse", "trust", "safety",
    "press", "media", "careers", "jobs", "partners", "community",
    "newsletter", "noreply", "no-reply", "donotreply", "do-not-reply",
  ],
  developmentDeployment: [
    "dev", "development", "devops", "ops", "test", "testing", "qa", "uat",
    "stage", "staging", "preprod", "pre-production", "prod", "production",
    "beta", "alpha", "preview", "demo", "example", "sample", "prototype",
    "canary", "build", "deploy", "deployment", "ci", "cd", "git", "github",
    "gitlab", "jenkins", "docker", "kubernetes",
  ],
  staticTechnicalRoutes: [
    "static", "assets", "asset", "images", "image", "img", "uploads",
    "upload", "files", "file", "downloads", "download", "storage", "public",
    "private", "fonts", "scripts", "styles", "favicon", "robots", "sitemap",
    "well-known", "acme-challenge", "autoconfig", "autodiscover", "mta-sts",
    "dmarc",
  ],
  brandProtection: [
    "kova", "kovadml", "kova-dml", "kovaweb", "kova-web", "kovaapp",
    "kova-app", "kova-mobile", "official", "team-kova", "kova-support",
    "kova-admin", "kova-security", "kova-api", "kova-status",
  ],
  ambiguousSpecial: [
    "null", "undefined", "unknown", "default", "anonymous", "guest",
    "everyone", "all", "me", "self", "invalid", "localdomain",
  ],
  routePrefixes: ["p"],
} as const;

export const RESERVED_USERNAMES: ReadonlySet<string> = new Set(
  Object.values(RESERVED_USERNAME_CATEGORIES).flat(),
);

// Backend rule: 3-30 characters, starts with a letter, ends alphanumeric,
// letters/digits/hyphens/underscores only.
const USERNAME_PATTERN = /^[a-z][a-z0-9_-]{1,28}[a-z0-9]$/;

/** Canonical form: NFKC-normalized, trimmed and lowercased. */
export function normalizeMerchantUsername(value: string): string {
  return value.normalize("NFKC").trim().toLowerCase();
}

/** A username must already fit a single DNS label and backend policy. */
export function merchantSubdomainUsername(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const username = normalizeMerchantUsername(value);
  return USERNAME_PATTERN.test(username) && !RESERVED_USERNAMES.has(username)
    ? username
    : null;
}

/** Read the actual Host, not a caller-supplied forwarded-host header. */
export function merchantUsernameFromHost(host: string | null, allowLocalhost = process.env.NODE_ENV !== "production"): string | null {
  if (!host || !/^[a-z0-9._-]+(?::[0-9]{1,5})?$/i.test(host)) return null;
  const hostname = host.toLowerCase().replace(/:[0-9]+$/, "").replace(/\.$/, "");
  const roots = allowLocalhost ? [MERCHANT_SUBDOMAIN_ROOT, "localhost"] : [MERCHANT_SUBDOMAIN_ROOT];
  for (const root of roots) {
    if (hostname.endsWith(`.${root}`)) {
      return merchantSubdomainUsername(hostname.slice(0, -(root.length + 1)));
    }
  }
  return null;
}

export type MerchantSubdomainPage =
  | { view: "showroom" }
  | { view: "search" }
  | { view: "category"; category: string }
  | { view: "post"; kind: "product" | "property" | "post"; id: string };

export function parseMerchantSubdomainPage(path: string[] = []): MerchantSubdomainPage | null {
  if (path.length === 0) return { view: "showroom" };
  if (path.length === 1 && path[0] === "search") return { view: "search" };
  if (path.length === 2 && path[0] === "category") {
    const category = parseShowroomCategorySegment(path[1]);
    return category ? { view: "category", category } : null;
  }
  if (path.length === 3 && path[0] === "share"
    && (path[1] === "product" || path[1] === "property" || path[1] === "post")
    && isSafeShareId(path[2])) {
    return { view: "post", kind: path[1], id: path[2] };
  }
  return null;
}

/** Only page routes are rewritten. APIs, media, legal pages and assets stay put. */
export function merchantSubdomainRewrite(host: string | null, pathname: string, allowLocalhost = process.env.NODE_ENV !== "production"): string | null {
  const username = merchantUsernameFromHost(host, allowLocalhost);
  if (!username) return null;
  if (pathname === "/" || /^\/search\/?$/.test(pathname)
    || /^\/category\/[^/]+\/?$/.test(pathname)
    || /^\/share\/(?:product|property|post)\/[^/]+\/?$/.test(pathname)) {
    return `${MERCHANT_SUBDOMAIN_ROUTE}/${username}${pathname}`;
  }
  return null;
}
