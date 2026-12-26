"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { trackWebEvent } from "@/lib/analytics";
import { Icon } from "./Icons";
import { ListingsSkeleton } from "./LoadingSkeletons";
import { ShowroomShell } from "./ShowroomShell";
import styles from "./Showroom.module.css";

export function SearchScreen({ name, category, action, backHref, query, itemLabel, merchantId, children }: {
  name: string;
  category?: string | null;
  action: string;
  backHref: string;
  query: string;
  itemLabel: "products" | "properties" | "listings";
  merchantId?: string | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submittedQueries = useRef(new Set<string>());
  const [search, setSearch] = useState({ draft: query, routeQuery: query, navigations: [] as string[] });
  const [composing, setComposing] = useState(false);
  const [pending, startTransition] = useTransition();
  // Accept external URL changes (Clear, back/forward), without replacing newer
  // typing when an earlier debounced request finishes in the meantime.
  if (query !== search.routeQuery) {
    const navigation = search.navigations.indexOf(query);
    setSearch({
      draft: navigation < 0 ? query : search.draft,
      routeQuery: query,
      navigations: navigation < 0 ? [] : search.navigations.slice(navigation + 1),
    });
  }
  const draft = search.draft;
  const trimmed = draft.trim();
  const label = category ? `Search in ${category}` : `Search ${name}`;
  const placeholder = category ? `Search in ${category}...` : `Search ${itemLabel} in ${name}...`;
  const setDraft = (value: string) => setSearch((state) => ({ ...state, draft: value }));

  const navigate = useCallback((value: string) => {
    const committed = value.trim();
    if (committed && !submittedQueries.current.has(committed)) {
      submittedQueries.current.add(committed);
      trackWebEvent({
        name: "search_submit",
        merchantId,
        metadata: { scope: category ? "category" : "storefront" },
      });
    }
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (value) params.set("q", value);
    setSearch((state) => ({ ...state, navigations: [...state.navigations, value] }));
    startTransition(() => router.replace(params.size ? `${action}?${params}` : action, { scroll: false }));
  }, [action, category, merchantId, router]);

  useEffect(() => {
    if (composing || trimmed === query || search.navigations.at(-1) === trimmed) return;
    timer.current = setTimeout(() => {
      navigate(trimmed);
    }, 300);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [composing, navigate, query, search.navigations, trimmed]);

  function submit() {
    if (timer.current) clearTimeout(timer.current);
    if (!composing && trimmed !== query && search.navigations.at(-1) !== trimmed) navigate(trimmed);
    input.current?.blur();
  }

  const isLoading = Boolean(trimmed) && (pending || trimmed !== query);

  return (
    <ShowroomShell name={name} backHref={backHref} backLabel={category ? `Back to ${category}` : "Back to showroom"} backIconOnly searchPage headerContent={
      <form action={action} method="get" className={styles.pageSearchForm} role="search" onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <Icon name="search" width="17" height="17" />
        {category ? <input type="hidden" name="category" value={category} /> : null}
        <label className={styles.srOnly} htmlFor="showroom-search">{label}</label>
        <input ref={input} id="showroom-search" type="search" name="q" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={placeholder} autoFocus maxLength={120} autoComplete="off" enterKeyHint="search" onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)} onKeyDown={(event) => {
          if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
          if (draft) { event.preventDefault(); setDraft(""); }
          else router.push(backHref);
        }} />
        {draft ? <button type="button" className={styles.searchClear} aria-label="Clear search query" onClick={() => { setDraft(""); input.current?.focus(); }}><Icon name="close" width="15" height="15" /></button> : null}
        {isLoading ? <span className={styles.searchProgress} aria-hidden="true" /> : null}
      </form>
    }>
      <section className={`${styles.catalogue} ${styles.searchContent}`} aria-label={label} aria-busy={isLoading}>
        {!trimmed ? <div className={styles.searchPrompt}>
          <span className={styles.searchPromptIcon} aria-hidden="true"><Icon name="search" width="22" height="22" /></span>
          <h1>{category ? `Search ${category}` : `Search ${name}`}</h1>
          <p>{category ? `Type a name or keyword above to search within ${category}.` : `Type a ${itemLabel === "properties" ? "property" : itemLabel === "products" ? "product" : "listing"} name or keyword above to find matching items.`}</p>
        </div> : <>
          <h1 className={styles.srOnly}>{label}</h1>
          {query ? (
            <div className={styles.searchResults} data-loading={isLoading}>
              {children}
            </div>
          ) : (
            <div className={styles.softEnter}>
              <ListingsSkeleton search searchStatus />
            </div>
          )}
        </>}
      </section>
    </ShowroomShell>
  );
}
