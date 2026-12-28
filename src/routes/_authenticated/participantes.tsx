import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { participantsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/participantes")({
  loader: ({ context }) => context.queryClient.ensureQueryData(participantsQuery),
  head: () => ({
    meta: [
      { title: "Participantes — Bingo 2027" },
      {
        name: "description",
        content:
          "Classificação completa do Bingo 2027 e os cartões de todos os participantes, em modo de leitura.",
      },
      { property: "og:title", content: "Participantes — Bingo 2027" },
      {
        property: "og:description",
        content: "Classificação completa e os cartões de todos os participantes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ParticipantsPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function ParticipantsPage() {
  const { data: rows } = useSuspenseQuery(participantsQuery);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-extrabold">Participantes</h1>
      <p className="mt-2 text-muted-foreground">
        Classificação completa: 1 ponto por bingo concluído e 3 pontos extra por cada linha, coluna ou diagonal completa. Abra um cartão para o ver em modo de leitura.
      </p>

      {rows.length === 0 ? (
        <p className="mt-8 rounded-xl border-2 border-dashed border-border p-6 text-muted-foreground">
          Ainda não há participantes inscritos em nenhum bingo.
        </p>
      ) : (
        <ol className="mt-8 grid gap-3">
          {rows.map((row, index) => (
            <li
              key={row.userId}
              className="rounded-xl border-2 border-foreground bg-card px-4 py-3"
            >
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                <span className="w-7 font-display text-lg font-extrabold text-muted-foreground">
                  {index + 1}.
                </span>
                <div className="min-w-0">
                  <p className="truncate text-lg font-semibold">{row.displayName}</p>
                  <p className="text-xs text-muted-foreground">
                    {row.done} {row.done === 1 ? "bingo concluído" : "bingos concluídos"}
                    {row.lines > 0 &&
                      ` · ${row.lines} ${row.lines === 1 ? "linha completa" : "linhas completas"}`}
                  </p>
                </div>
                <span className="font-display text-xl font-extrabold tabular-nums">
                  {row.score}
                  <span className="ml-1 text-xs font-semibold text-muted-foreground">pts</span>
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2 pl-10">
                {row.cards.map((card) => (
                  <Link
                    key={card.id}
                    to="/cartoes/$cardId"
                    params={{ cardId: card.id }}
                    className="rounded-full border-2 border-foreground bg-secondary px-3 py-1 text-sm font-semibold transition-colors hover:bg-accent"
                  >
                    {card.bingoName}
                  </Link>
                ))}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
