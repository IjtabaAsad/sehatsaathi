export function BotanicalMark({
  className,
  size,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      width={size}
      height={size}
      fill="none"
      className={className ?? (size ? "shrink-0" : "h-7 w-7 text-[#28030F]")}
      aria-hidden="true"
    >
      <path
        d="M18 18C18 11.5 13 6.5 9.2 9.2C6.5 11.2 11.5 18 18 18ZM18 18C24.5 18 29.5 13 26.8 9.2C24.8 6.5 18 11.5 18 18ZM18 18C18 24.5 23 29.5 26.8 26.8C29.5 24.8 24.5 18 18 18ZM18 18C11.5 18 6.5 23 9.2 26.8C11.2 29.5 18 24.5 18 18Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="18" r="2.1" fill="currentColor" />
    </svg>
  );
}
