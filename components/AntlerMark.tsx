export function AntlerMark({ className = 'brand__mark' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 21V9.5" />
      <path d="M12 13 5.2 8.4" />
      <path d="M12 13 18.8 8.4" />
      <path d="M5.2 8.4 3.4 4.6" />
      <path d="M5.2 8.4 6.4 3.6" />
      <path d="M18.8 8.4 20.6 4.6" />
      <path d="M18.8 8.4 17.6 3.6" />
    </svg>
  );
}
