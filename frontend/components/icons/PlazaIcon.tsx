import { cn } from "@/lib/utils/cn";

/**
 * 広場タブ用アイコン（噴水）
 */
export function PlazaIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
      aria-hidden
    >
      {/* 池・広場の縁 */}
      <ellipse cx="12" cy="18" rx="8" ry="2.5" />
      {/* 台座 */}
      <path d="M9 18V14h6v4" />
      <path d="M8 14h8l-1-3H9l-1 3z" />
      {/* 水柱 */}
      <path d="M12 11V4" />
      <path d="M12 7c-2 0-3.5-1.5-3.5-3" />
      <path d="M12 7c2 0 3.5-1.5 3.5-3" />
      <path d="M12 9c-1.5 0-2.5-1-2.5-2" />
      <path d="M12 9c1.5 0 2.5-1 2.5-2" />
    </svg>
  );
}