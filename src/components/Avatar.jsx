import { gradientFor, initialOf } from "../utils";

export default function Avatar({ name, size = 44, online = false, ring = "ring-ink-900" }) {
  const [a, b] = gradientFor(name);
  return (
    <span
      className="relative inline-flex flex-none select-none items-center justify-center rounded-full font-semibold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        background: `linear-gradient(135deg, ${a}, ${b})`,
      }}
    >
      {initialOf(name)}
      {online && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 animate-ring rounded-full bg-online ring-2 ${ring}`}
          title="Online"
        />
      )}
    </span>
  );
}
