"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
          background: "#f8faf9",
          color: "#1f2937",
          padding: 16,
        }}
      >
        <div style={{ textAlign: "center", maxWidth: 440 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/kova-logo-main.svg"
            alt="Kova"
            height={36}
            style={{ height: 36, width: "auto", margin: "0 auto 16px" }}
          />
          <h1 style={{ fontSize: 28, margin: "0 0 8px", color: "#111827" }}>Something spilled the shelf</h1>
          <p style={{ color: "#4b5563", lineHeight: 1.6, margin: "0 0 20px" }}>
            Kova hit an unexpected error. Try loading the page again.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                minHeight: 44,
                padding: "10px 18px",
                borderRadius: 10,
                border: "none",
                background: "#248740",
                color: "#fff",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            <a
              href="https://www.kovadml.com/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: 44,
                padding: "10px 18px",
                borderRadius: 10,
                border: "1px solid #e5e7eb",
                color: "#111827",
                fontWeight: 700,
                textDecoration: "none",
                background: "#fff",
              }}
            >
              Return to Kova
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
