import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { ShareAppLinks } from "@/components/ShareAppLinks";
import { ShareCta } from "@/components/ShareCta";
import { PriceBreakdown } from "@/components/showroom/PriceBreakdown";
import { RatingSummary, ReviewsSection } from "@/components/showroom/ReviewsSection";
import { ShareImage } from "@/components/ShareImage";
import type { ShareFact, ShareResolution } from "@/lib/share/data";
import { showroomPath } from "@/lib/share/navigation";
import { isShareKind, isSafeShareId } from "@/lib/share";

function initialsFor(name: string): string {
  const parts = name
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 2);

  return (
    parts
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "K"
  );
}

const unavailableCopy = {
  invalid: {
    title: "This Kova link is incomplete.",
    lede: "Check that you copied the whole link, or ask whoever sent it to share it again.",
  },
  not_found: {
    title: "This Kova link is no longer available.",
    lede: "The listing or profile may have been removed. Ask the sender for a new link.",
  },
  error: {
    title: "Kova could not load this link.",
    lede: "The link is in the right format, but Kova could not reach the listing right now. Try again in a moment.",
  },
} as const;

// These facts are the showroom summary in the app. They read better as a
// numbers strip than as rows in the details list.
const profileStatLabels = new Set(["Rating", "Posts", "Followers", "Deals"]);

function MediaBadge({ hasImage }: { hasImage: boolean }) {
  const label = hasImage ? "Photo + video" : "Video only";
  return <span className="share-detail__media-badge">{label}</span>;
}

function Facts({ facts }: { facts: ShareFact[] }) {
  if (facts.length === 0) return null;

  return (
    <dl className="share-detail__facts">
      {facts.map((fact) => (
        <div
          className={`share-detail__fact${
            fact.value.length > 26 ? " share-detail__fact--wide" : ""
          }`}
          key={fact.label}
        >
          <dt>{fact.label}</dt>
          <dd>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Nav />
      <main id="main">{children}</main>
      <Footer />
    </>
  );
}

export function ShareDetail({ share }: { share: ShareResolution }) {
  if (share.status !== "ok") {
    const copy = unavailableCopy[share.reason];

    return (
      <Shell>
        <section
          className="share-detail share-detail--unavailable"
          aria-labelledby="share-detail-title"
        >
          <div className="container">
            <article className="share-detail__card share-detail__card--unavailable">
              <div className="share-detail__body">
                <h1
                  className="display share-detail__title"
                  id="share-detail-title"
                >
                  {copy.title}
                </h1>
                <p className="share-detail__lede">{copy.lede}</p>
                {share.reason === "error" && isShareKind(share.kind) && isSafeShareId(share.id) ? (
                  <a className="btn btn--brand" href={showroomPath(share.kind, share.id)}>
                    Try again
                  </a>
                ) : null}
              </div>
            </article>

            <ShareCta appUrl={null} />
          </div>
        </section>
      </Shell>
    );
  }

  const isProfile = share.entity === "merchant";
  const image = share.image;
  const stats = isProfile
    ? share.facts.filter((fact) => profileStatLabels.has(fact.label))
    : [];

  // Location and listing type read better as one line under the price than as
  // two cells in the details grid.
  const meta = isProfile
    ? null
    : ["Listing", "Location"]
        .map((label) => share.facts.find((fact) => fact.label === label)?.value)
        .filter((value): value is string => Boolean(value))
        .join(" · ");

  const facts = share.facts.filter((fact) => {
    if (isProfile) return !profileStatLabels.has(fact.label);
    return fact.label !== "Location" && fact.label !== "Listing";
  });

  if (isProfile) {
    const verifiedBadge = share.isVerified ? "/brand/verified-blue.svg" : null;

    return (
      <Shell>
        <ShareAppLinks appUrl={share.appUrl} />
        <section className="share-detail" aria-labelledby="share-detail-title">
          <div className="container">
            <article className="share-detail__card share-detail__card--profile">
              <div className="share-profile__identity">
                <div className="share-profile__avatar">
                  <ShareImage
                    variant="profile"
                    src={image?.url ?? null}
                    alt={image?.alt ?? share.title}
                    initials={initialsFor(share.title)}
                    hasVideo={false}
                  />
                  {verifiedBadge ? (
                    <img
                      className="share-profile__verified"
                      src={verifiedBadge}
                      alt="Verified merchant"
                      width="22"
                      height="22"
                    />
                  ) : null}
                </div>

                <div className="share-profile__id">
                  <p className="share-profile__role">{share.eyebrow}</p>
                  <h1
                    className="display share-detail__title"
                    id="share-detail-title"
                  >
                    {share.title}
                  </h1>
                  {share.handle ? (
                    <p className="share-detail__handle">{share.handle}</p>
                  ) : null}
                </div>
              </div>

              <div className="share-detail__body">
                {stats.length > 0 ? (
                  <dl className="share-profile__stats">
                    {stats.map((stat) => (
                      <div className="share-profile__stat" key={stat.label}>
                        <dt>{stat.label}</dt>
                        <dd>{stat.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}

                <Facts facts={facts} />

                <ReviewsSection reviews={share.reviews} appUrl={share.appUrl} kindLabel="merchant" theme="share" merchantId={share.id} surface="share_detail" />
              </div>
            </article>

            <ShareCta appUrl={share.appUrl} merchantId={share.id} surface="share_detail" />
          </div>
        </section>
      </Shell>
    );
  }

  return (
    <Shell>
      <ShareAppLinks appUrl={share.appUrl} />
      <section className="share-detail" aria-labelledby="share-detail-title">
        <div className="container">
          <article className="share-detail__card">
            <div className="share-detail__media">
              <ShareImage
                src={image?.url ?? null}
                alt={image?.alt ?? share.title}
                initials={initialsFor(share.title)}
                hasVideo={share.videoCount > 0}
              />
              {share.videoCount > 0 ? (
                <MediaBadge hasImage={image !== null} />
              ) : null}
            </div>

            <div className="share-detail__body">
              <h1
                className="display share-detail__title"
                id="share-detail-title"
              >
                {share.title}
              </h1>

              {share.price ? (
                <p className="share-detail__price">{share.price}</p>
              ) : null}

              {share.priceBreakdown?.hasFee ? (
                <div className="share-detail__breakdown">
                  <PriceBreakdown breakdown={share.priceBreakdown} embedded />
                </div>
              ) : null}

              {share.ratingCount !== null && share.ratingCount > 0 && share.ratingAvg !== null ? (
                <RatingSummary average={share.ratingAvg} count={share.ratingCount} theme="share" />
              ) : null}

              {meta ? <p className="share-detail__meta">{meta}</p> : null}

              {share.description ? (
                <p className="share-detail__lede">{share.description}</p>
              ) : null}

              <Facts facts={facts} />

              <ReviewsSection reviews={share.reviews} appUrl={share.appUrl} kindLabel={share.postType === "PROPERTY" ? "listing" : "product"} theme="share" merchantId={share.merchantId} postId={share.id} surface="share_detail" />
            </div>
          </article>

          <ShareCta appUrl={share.appUrl} merchantId={share.merchantId} postId={share.id} surface="share_detail" />
        </div>
      </section>
    </Shell>
  );
}
