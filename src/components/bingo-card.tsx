import { Check, Clock, Snowflake } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CardCell, CellStatus } from "@/lib/queries";

const COLUMNS: Record<number, string> = {
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
  6: "grid-cols-6",
  7: "grid-cols-7",
};

const STATUS_LABEL: Record<CellStatus, string> = {
  empty: "por fazer",
  pending: "pendente",
  done: "concluído",
};

const STATUS_CLASS: Record<CellStatus, string> = {
  empty: "bg-card text-card-foreground",
  pending: "bg-warning text-warning-foreground",
  done: "bg-success text-success-foreground",
};

export function BingoCard({
  cells,
  size,
  cardFrozen,
  onCellClick,
}: {
  cells: CardCell[];
  size: number;
  cardFrozen: boolean;
  onCellClick?: ((cell: CardCell) => void) | undefined;
}) {
  return (
    <div
      className={cn(
        "grid gap-1 rounded-2xl border-2 border-foreground bg-secondary p-2 shadow-pop sm:p-3",
        size >= 6 ? "sm:gap-1.5" : "gap-1.5 sm:gap-2.5",
        COLUMNS[size] ?? "grid-cols-5",
      )}
    >
      {cells.map((cell) => {
        const frozen = cardFrozen || cell.frozen;
        const className = cn(
          "relative flex aspect-square min-w-0 items-center justify-center rounded-lg border-2 border-foreground p-0.5 text-center font-semibold leading-tight sm:rounded-xl sm:p-1.5",
          size >= 6 ? "text-[8px] sm:text-xs" : "text-[10px] sm:text-sm",
          STATUS_CLASS[cell.status],
          frozen && "border-dashed border-ice-foreground",
          frozen && cell.status === "empty" && "bg-ice text-ice-foreground",
          onCellClick &&
            "cursor-pointer transition-transform hover:-translate-y-0.5 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
        );
        const content = (
          <>
            <span className="line-clamp-4 break-words sm:line-clamp-5">{cell.title}</span>
            {cell.status === "done" && (
              <Check aria-hidden="true" className="absolute right-0.5 top-0.5 size-3 sm:size-4" />
            )}
            {cell.status === "pending" && (
              <Clock aria-hidden="true" className="absolute right-0.5 top-0.5 size-3 sm:size-4" />
            )}
            {frozen && (
              <Snowflake
                aria-hidden="true"
                className="absolute bottom-0.5 left-0.5 size-3 sm:size-4"
              />
            )}
          </>
        );
        const label = `${cell.title} — ${STATUS_LABEL[cell.status]}${frozen ? ", congelado" : ""}`;
        return onCellClick ? (
          <button
            key={cell.id}
            type="button"
            aria-label={label}
            title={cell.title}
            className={className}
            onClick={() => onCellClick(cell)}
          >
            {content}
          </button>
        ) : (
          <div key={cell.id} role="img" aria-label={label} title={cell.title} className={className}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

export function CardLegend() {
  const item = "inline-flex items-center gap-1.5";
  const dot = "inline-block size-3.5 rounded-sm border-2 border-foreground";
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
      <span className={item}>
        <span className={cn(dot, "bg-success")} /> Bingo concluído
      </span>
      <span className={item}>
        <span className={cn(dot, "bg-warning")} /> Pendente de aprovação
      </span>
      <span className={item}>
        <span className={cn(dot, "border-dashed border-ice-foreground bg-ice")} /> Congelado
      </span>
    </div>
  );
}
