export type ShareAccountRole = "agent" | "vendor";

export const SELLER_PROFILE_SHARE_MESSAGE =
  "Follow me on Kova Market! Explore my products, find something you love, and buy directly from me.";

export const AGENT_PROFILE_SHARE_MESSAGE =
  "Follow me on Kova Market! Explore my available properties and find your next home or investment.";

export function profileShareMessage(role: ShareAccountRole): string {
  return role === "agent"
    ? AGENT_PROFILE_SHARE_MESSAGE
    : SELLER_PROFILE_SHARE_MESSAGE;
}
