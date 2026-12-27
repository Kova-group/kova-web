import Link from "next/link";
import type { ReactNode } from "react";

import { site } from "@/lib/site";
import type { ShareAccountRole } from "@/lib/share/messages";
import { Icon } from "./Icons";
import { ProfileLinkContextMenu } from "./ProfileLinkContextMenu";
import { ProfileScrollTop } from "./ProfileScrollTop";
import styles from "./Showroom.module.css";

export function ShowroomShell({ children, backHref, backLabel = "Back to showroom", name, pendingBack = false, backIconOnly = false, searchPage = false, profilePage = false, profileAccountRole, profileUrl, headerContent }: {
  children: ReactNode;
  backHref?: string;
  backLabel?: string;
  name?: string;
  pendingBack?: boolean;
  backIconOnly?: boolean;
  searchPage?: boolean;
  profilePage?: boolean;
  profileAccountRole?: ShareAccountRole;
  profileUrl?: string;
  headerContent?: ReactNode;
}) {
  return (
    <div
      className={`${styles.shell} ${styles.showroomScope}${searchPage ? ` ${styles.searchPage}` : ""}${profilePage ? ` ${styles.profileScope}` : ""}`}
      data-kova-showroom="true"
      data-kova-profile={profilePage ? "true" : undefined}
    >
      {backHref || pendingBack ? <header className={`${styles.header}${searchPage ? ` ${styles.searchHeader}` : ""}`}>
        <div className={styles.headerInner}>
          {backHref ? (
            <Link href={backHref} prefetch={false} className={backIconOnly ? styles.iconLink : styles.backLink} aria-label={backLabel}>
              <span className={styles.categoryArrow} aria-hidden="true"><Icon name="arrow-left" width="15" height="15" /></span><span className={backIconOnly ? styles.srOnly : undefined}>{backLabel}</span>
            </Link>
          ) : pendingBack ? (
            <span className={backIconOnly ? styles.iconLink : styles.backLink} aria-hidden="true">
              <span className={`${styles.categoryArrow} ${styles.skeleton}`} />
              {backIconOnly ? null : <span className={`${styles.skeleton} ${styles.loadingBack}`} />}
            </span>
          ) : null}
          {headerContent}
        </div>
      </header> : null}
      <main id="main" className={styles.main}>{children}</main>
      <footer className={styles.footer}>
        <span>{name || "Kova showroom"}</span>
        <Link href={site.url} className={styles.powered}>Powered by <img src="/brand/kova-logo-main.svg" alt="Kova" width="55" height="13" /></Link>
      </footer>
      {profilePage ? (
        <>
          <ProfileScrollTop />
          <ProfileLinkContextMenu accountRole={profileAccountRole} profileUrl={profileUrl} />
        </>
      ) : null}
    </div>
  );
}
