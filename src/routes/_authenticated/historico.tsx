import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/bingo";
import { historyQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/historico")({
  loader: ({ context }) => context.queryClient.ensureInfiniteQueryData(historyQuery),
  head: () => ({
    meta: [
      { title: "Histórico — Bingo 2027" },
      { name: "description", content: "Todos os bingos concluídos, do mais recente ao mais antigo." },
      { property: "og:title", content: "Histórico — Bingo 2027" },
      {
        property: "og:description",
        content: "Todos os bingos concluídos, do mais recente ao mais antigo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: HistoryPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function HistoryPage() {
  const { data, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useSuspenseInfiniteQuery(historyQuery);
  const rows = data.pages.flat();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-extrabold">Histórico</h1>
      <p className="mt-2 text-muted-foreground">
        Todos os bingos concluídos por todos os participantes, do mais recente ao mais antigo.
      </p>

      {rows.length === 0 ? (
        <p className="mt-8 rounded-xl border-2 border-dashed border-border p-6 text-muted-foreground">
          Ainda ninguém concluiu um bingo.
        </p>
      ) : (
        <ol className="mt-8 grid gap-2.5">
          {rows.map((row) => (
            <li
              key={row.id}
              className="grid gap-1 rounded-xl border-2 border-foreground bg-card px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4"
            >
              <div className="min-w-0">
                <p className="font-semibold">
                  {row.participant}
                  <span className="font-normal text-muted-foreground"> concluiu </span>
                  {row.activity}
                </p>
                <p className="text-sm text-muted-foreground">
                  {row.cardId ? (
                    <Link
                      to="/cartoes/$cardId"
                      params={{ cardId: row.cardId }}
                      className="underline underline-offset-2 hover:text-foreground"
                    >
                      {row.bingoName}
                    </Link>
                  ) : (
                    row.bingoName
                  )}
                </p>
              </div>
              <time
                dateTime={row.markedAt ?? undefined}
                className="text-sm font-semibold tabular-nums text-muted-foreground"
              >
                {row.markedAt ? formatDateTime(row.markedAt) : "—"}
              </time>
            </li>
          ))}
        </ol>
      )}

      {hasNextPage && (
        <Button
          variant="outline"
          className="mt-6"
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          {isFetchingNextPage ? "A carregar…" : "Carregar mais"}
        </Button>
      )}
    </div>
  );
}
