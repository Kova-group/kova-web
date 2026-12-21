"use client";

import Image from "next/image";

export function ErrorState({
  title = "Something spilled the shelf",
  message = "We hit a snag loading this page. Give it another try — if it keeps happening, head back to Kova.",
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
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
        <div className="state-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <h1>{title}</h1>
        <p>{message}</p>
        <div className="state-actions">
          {onRetry && (
            <button type="button" className="btn btn--brand" onClick={onRetry}>
              Try again
            </button>
          )}
          <a className="btn btn--outline" href="https://www.kovadml.com/">
            Return to Kova
          </a>
        </div>
      </div>
    </main>
  );
}
