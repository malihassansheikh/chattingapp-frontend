const base = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

export const SearchIcon = (p) => (
  <svg {...base} {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);
export const PlusIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const PhoneIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2Z" />
  </svg>
);
export const VideoIcon = (p) => (
  <svg {...base} {...p}>
    <rect x="3" y="6" width="12" height="12" rx="3" />
    <path d="m15 11 6-3.5v9L15 13" />
  </svg>
);
export const SmileIcon = (p) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M8.5 14a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" />
  </svg>
);
export const ClipIcon = (p) => (
  <svg {...base} {...p}>
    <path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.5a1.7 1.7 0 0 1-2.4-2.4L14 7.5" />
  </svg>
);
export const SendIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7Z" />
  </svg>
);
export const CheckIcon = (p) => (
  <svg {...base} width={16} height={16} strokeWidth={2.2} {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
export const CheckCheckIcon = (p) => (
  <svg {...base} width={16} height={16} strokeWidth={2.2} {...p}>
    <path d="m1.5 12.5 4.5 4.5 10-10M10 15.5l2 2 9.5-10" />
  </svg>
);
export const BackIcon = (p) => (
  <svg {...base} {...p}>
    <path d="m15 5-7 7 7 7" />
  </svg>
);
export const MoreIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M12 5h.01M12 12h.01M12 19h.01" strokeWidth={2.6} />
  </svg>
);
export const ArrowDownIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M12 5v14m0 0 6-6m-6 6-6-6" />
  </svg>
);
export const CloseIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
export const LogoutIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M16 8l4 4-4 4M20 12H9" />
  </svg>
);
export const ImageOffIcon = (p) => (
  <svg {...base} {...p}>
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <path d="m3 16 5-5 4 4 3-3 6 6M9 9h.01" />
  </svg>
);
export const ChatLogoIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H10l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />
  </svg>
);
export const MicIcon = (p) => (
  <svg {...base} {...p}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </svg>
);
export const MicOffIcon = (p) => (
  <svg {...base} {...p}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3M3 3l18 18" />
  </svg>
);
export const VideoOffIcon = (p) => (
  <svg {...base} {...p}>
    <rect x="3" y="6" width="12" height="12" rx="3" />
    <path d="m15 11 6-3.5v9L15 13M3 3l18 18" />
  </svg>
);
export const FlipCameraIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M20 12a8 8 0 0 0-14-5.3L4 9M4 4v5h5M4 12a8 8 0 0 0 14 5.3L20 15M20 20v-5h-5" />
  </svg>
);
