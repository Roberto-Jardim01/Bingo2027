import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string | undefined }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-foreground bg-primary"
      >
        <span className="grid size-5 place-items-center rounded-full border-2 border-foreground bg-background text-[9px] font-bold leading-none text-foreground">
          27
        </span>
      </span>
      <span className="font-display text-xl font-extrabold tracking-tight text-foreground">
        Bingo 2027
      </span>
    </span>
  );
}
