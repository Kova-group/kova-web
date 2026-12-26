import type { SVGProps } from "react";

type IconName = "arrow-left" | "arrow-right" | "search" | "share" | "close" | "play" | "chevron-left" | "chevron-right" | "camera" | "download" | "copy" | "chat" | "expand";

const paths: Record<IconName, string> = {
  "arrow-left": "M19 12H5m6-6-6 6 6 6",
  "arrow-right": "M5 12h14m-6-6 6 6-6 6",
  search: "m21 21-4.5-4.5M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  share: "M12 16V3m-5 5 5-5 5 5M5 13v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7",
  close: "m6 6 12 12M6 18 18 6",
  play: "m9 5 11 7-11 7V5Z",
  "chevron-left": "m15 5-7 7 7 7",
  "chevron-right": "m9 5 7 7-7 7",
  camera: "M4 6h3l2-3h6l2 3h3a1 1 0 0 1 1 1v13H3V7a1 1 0 0 1 1-1Zm12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  download: "M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4",
  copy: "M8 8h12v13H8V8ZM16 8V3H3v13h5",
  chat: "M21 11.5a9 9 0 0 1-13.4 7.8L3 21l1.7-4.6A9 9 0 1 1 21 11.5Z",
  expand: "M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7",
};

export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d={paths[name]} />
    </svg>
  );
}
