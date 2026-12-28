import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Snowflake } from "lucide-react";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Progress } from "@/components/ui/progress";
import { myCardsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/meus-bingos")({
  loader: ({ context }) => context.queryClient.ensureQueryData(myCardsQuery(context.userId)),
  head: () => ({
    meta: [
      { title: "Meus Bingos — Bingo 2027" },
      { name: "description", content: "Os bingos em que está inscrito e os seus cartões." },
      { property: "og:title", content: "Meus Bingos — Bingo 2027" },
      { property: "og:description", content: "Os bingos em que está inscrito e os seus cartões." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MyBingosPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function MyBingosPage() {
  const { userId } = Route.useRouteContext();
  const { data: cards } = useSuspenseQuery(myCardsQuery(userId));

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-extrabold">Meus Bingos</h1>
      <p className="mt-2 text-muted-foreground">
        Cada bingo tem o seu cartão, com as atividades numa ordem só sua.
      </p>

      {cards.length === 0 ? (
        <p className="mt-8 rounded-xl border-2 border-dashed border-border p-6 text-muted-foreground">
          Ainda não está inscrito em nenhum bingo. Quando o administrador o inscrever, o seu cartão
          aparece aqui.
        </p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {cards.map((card) => (
            <li key={card.id}>
              <Link
                to="/cartoes/$cardId"
                params={{ cardId: card.id }}
                className="block rounded-2xl border-2 border-foreground bg-card p-5 shadow-pop transition-transform hover:-translate-y-0.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="min-w-0 truncate text-xl font-extrabold">{card.bingoName}</h2>
                  <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">
                    {card.size}x{card.size}
                  </span>
                </div>
                {card.description && (
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                    {card.description}
                  </p>
                )}
                <Progress
                  className="mt-4"
                  value={card.total === 0 ? 0 : (card.done / card.total) * 100}
                  aria-label="Atividades concluídas"
                />
                <p className="mt-2 flex flex-wrap items-center gap-x-3 text-sm font-semibold">
                  <span>
                    {card.done} de {card.total} concluídos
                  </span>
                  {card.pending > 0 && (
                    <span className="text-muted-foreground">{card.pending} pendentes</span>
                  )}
                  {card.frozen && (
                    <span className="inline-flex items-center gap-1 text-ice-foreground">
                      <Snowflake aria-hidden="true" className="size-4" /> Congelado
                    </span>
                  )}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
