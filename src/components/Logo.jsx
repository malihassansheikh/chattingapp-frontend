import { ChatLogoIcon } from "./icons";

export default function Logo({ size = 40 }) {
  return (
    <span
      className="inline-grid flex-none place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-lg shadow-brand-700/30"
      style={{ width: size, height: size }}
    >
      <ChatLogoIcon width={size * 0.52} height={size * 0.52} />
    </span>
  );
}
