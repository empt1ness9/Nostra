export function NostraMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">
      <path d="M32 4 C32 20 44 32 60 32 C44 32 32 44 32 60 C32 44 20 32 4 32 C20 32 32 20 32 4 Z" />
      <path
        d="M48 12 C48 18 52 22 58 22 C52 22 48 26 48 32 C48 26 44 22 38 22 C44 22 48 18 48 12 Z"
        opacity="0.85"
      />
      <path
        d="M52 38 C52 42 55 45 59 45 C55 45 52 48 52 52 C52 48 49 45 45 45 C49 45 52 42 52 38 Z"
        opacity="0.7"
      />
    </svg>
  );
}
