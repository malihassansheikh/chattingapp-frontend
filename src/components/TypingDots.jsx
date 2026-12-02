export default function TypingDots() {
  const dot = "h-1.5 w-1.5 rounded-full bg-slate-400 animate-dot";
  return (
    <span className="inline-flex h-4 items-center gap-1" aria-hidden="true">
      <i className={dot} />
      <i className={`${dot} [animation-delay:150ms]`} />
      <i className={`${dot} [animation-delay:300ms]`} />
    </span>
  );
}
