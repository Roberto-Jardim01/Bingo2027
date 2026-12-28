import { useState } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Snowflake } from "lucide-react";
import { BingoCard, CardLegend } from "@/components/bingo-card";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { useCardAction } from "@/hooks/use-card-action";
import type { CardAction } from "@/lib/actions";
import { cardScore, countLines, formatDateTime } from "@/lib/bingo";
import { cardQuery, type CardCell } from "@/lib/queries";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/_authenticated/cartoes/$cardId")({
  loader: async ({ context, params }) => {
    if (!UUID.test(params.cardId)) throw notFound();
    const card = await context.queryClient.ensureQueryData(cardQuery(params.cardId));
    if (!card) throw notFound();
    return { title: `${card.bingoName} — cartão de ${card.participant}` };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} — Bingo 2027` },
          { name: "description", content: `${loaderData.title}, no Bingo 2027.` },
          { property: "og:title", content: loaderData.title },
          { property: "og:description", content: `${loaderData.title}, no Bingo 2027.` },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary" },
        ]
      : [{ title: "Cartão — Bingo 2027" }, { name: "robots", content: "noindex" }],
  }),
  component: CardPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function CardPage() {
  const { cardId } = Route.useParams();
  const { data: card } = useSuspenseQuery(cardQuery(cardId));
  const { user } = useAuth();
  const action = useCardAction();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!card) return <RouteNotFound />;

  const isOwner = user?.id === card.userId;
  const isAdmin = user?.isAdmin === true;
  const canAct = isOwner || isAdmin;
  const donePositions = card.cells.filter((c) => c.status === "done").map((c) => c.position);
  const done = donePositions.length;
  const lines = countLines(card.size, donePositions);
  const score = cardScore(card.size, donePositions);
  const selected = card.cells.find((c) => c.id === selectedId) ?? null;

  function run(next: CardAction) {
    action.mutate(next, { onSuccess: () => setSelectedId(null) });
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Cartão de {card.participant}
      </p>
      <h1 className="mt-1 text-4xl font-extrabold">{card.bingoName}</h1>
      {card.bingoDescription && (
        <p className="mt-2 text-muted-foreground">{card.bingoDescription}</p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <span className="rounded-full border-2 border-foreground bg-success px-3 py-1 text-sm font-bold text-success-foreground">
          {done} de {card.cells.length} concluídos
        </span>
        <span className="rounded-full border-2 border-foreground bg-card px-3 py-1 text-sm font-bold">
          {lines} {lines === 1 ? "linha completa" : "linhas completas"} · {score} pts
        </span>
        {card.frozen && (
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-dashed border-ice-foreground bg-ice px-3 py-1 text-sm font-bold text-ice-foreground">
            <Snowflake aria-hidden="true" className="size-4" /> Cartão congelado
          </span>
        )}
        {isAdmin && (
          <Button
            variant="outline"
            size="sm"
            disabled={action.isPending}
            onClick={() => run({ kind: "freezeCard", cardId: card.id, frozen: !card.frozen })}
          >
            {card.frozen ? "Descongelar cartão" : "Congelar cartão"}
          </Button>
        )}
      </div>

      <p className="mt-4 text-sm text-muted-foreground">
        {isAdmin
          ? "Toque numa atividade para atribuir, validar, congelar ou cancelar."
          : isOwner
            ? "Toque numa atividade para a marcar."
            : "Modo de leitura."}
      </p>

      <div className="mt-4">
        <BingoCard
          cells={card.cells}
          size={card.size}
          cardFrozen={card.frozen}
          onCellClick={canAct ? (cell) => setSelectedId(cell.id) : undefined}
        />
      </div>

      <div className="mt-5">
        <CardLegend />
      </div>

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent>
          {selected && (
            <CellActions
              cell={selected}
              cardFrozen={card.frozen}
              isOwner={isOwner}
              isAdmin={isAdmin}
              busy={action.isPending}
              run={run}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CellActions({
  cell,
  cardFrozen,
  isOwner,
  isAdmin,
  busy,
  run,
}: {
  cell: CardCell;
  cardFrozen: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  busy: boolean;
  run: (action: CardAction) => void;
}) {
  const locked = cardFrozen || cell.frozen;
  const ownerCanMark = isOwner && cell.status === "empty" && !locked;

  const state =
    cell.status === "done"
      ? `Bingo concluído${cell.markedAt ? ` a ${formatDateTime(cell.markedAt)}` : ""}.`
      : cell.status === "pending"
        ? "Pendente: aguarda aprovação do administrador."
        : cardFrozen
          ? "Este cartão está congelado."
          : cell.frozen
            ? "Esta atividade está congelada."
            : "Ainda por fazer.";

  return (
    <>
      <DialogHeader>
        <DialogTitle>{cell.title}</DialogTitle>
        <DialogDescription>{state}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-2">
        {ownerCanMark && (
          <>
            <Button
              disabled={busy}
              className="bg-success text-success-foreground hover:bg-success/90"
              onClick={() => run({ kind: "mark", cellId: cell.id, status: "done" })}
            >
              Adicionar Bingo
            </Button>
            <Button
              disabled={busy}
              className="bg-warning text-warning-foreground hover:bg-warning/90"
              onClick={() => run({ kind: "mark", cellId: cell.id, status: "pending" })}
            >
              Adicionar Bingo Pendente
            </Button>
          </>
        )}
        {isAdmin && cell.status === "empty" && !ownerCanMark && (
          <Button
            disabled={busy}
            className="bg-success text-success-foreground hover:bg-success/90"
            onClick={() => run({ kind: "setStatus", cellId: cell.id, status: "done" })}
          >
            Atribuir Bingo
          </Button>
        )}
        {isAdmin && cell.status === "pending" && (
          <Button
            disabled={busy}
            className="bg-success text-success-foreground hover:bg-success/90"
            onClick={() => run({ kind: "setStatus", cellId: cell.id, status: "done" })}
          >
            Validar Bingo
          </Button>
        )}
        {isAdmin && cell.status !== "empty" && (
          <Button
            disabled={busy}
            variant="destructive"
            onClick={() => run({ kind: "setStatus", cellId: cell.id, status: "empty" })}
          >
            Cancelar Bingo
          </Button>
        )}
        {isAdmin && (
          <Button
            disabled={busy}
            variant="outline"
            onClick={() => run({ kind: "freezeCell", cellId: cell.id, frozen: !cell.frozen })}
          >
            {cell.frozen ? "Descongelar atividade" : "Congelar atividade"}
          </Button>
        )}
      </div>
    </>
  );
}
