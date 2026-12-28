import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { useAuth } from "@/hooks/use-auth";
import { topFiveQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bingo 2027 — Leaderboard" },
      {
        name: "description",
        content:
          "Bingo de atividades entre amigos: as mesmas atividades para todos, baralhadas em cada cartão. Entre para ver a classificação.",
      },
      { property: "og:title", content: "Bingo 2027 — Leaderboard" },
      {
        property: "og:description",
        content: "As mesmas atividades para todos, baralhadas em cada cartão. Entre para ver a classificação.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const RANK_CLASS = ["bg-warning text-warning-foreground", "bg-secondary", "bg-accent"];

function Index() {
  const { user, isLoading } = useAuth();
  // The leaderboard is for members only, and the session only exists in the browser.
  const { data: top } = useQuery({ ...topFiveQuery, enabled: user !== null });

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:items-start md:py-16">
      <section>
        <p className="inline-block rounded-full border-2 border-foreground bg-warning px-3 py-1 text-xs font-bold uppercase tracking-wide text-warning-foreground">
          Mesmas atividades, cartões diferentes
        </p>
        <h1 className="mt-5 text-5xl font-extrabold leading-[0.95] sm:text-7xl">
          Bingo <span className="text-primary">2027</span>
        </h1>
        <p className="mt-5 max-w-md text-lg text-muted-foreground">
          Cada participante recebe as mesmas atividades, baralhadas no seu próprio cartão. Conclua
          atividades, marque os seus bingos e suba no leaderboard.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {!isLoading &&
            (user ? (
              <Button asChild size="lg" className="border-2 border-foreground shadow-pop-sm">
                <Link to="/meus-bingos">Abrir os meus bingos</Link>
              </Button>
            ) : (
              <Button asChild size="lg" className="border-2 border-foreground shadow-pop-sm">
                <Link to="/auth">Entrar</Link>
              </Button>
            ))}
          {user && (
            <Button asChild size="lg" variant="outline" className="border-2 border-foreground">
              <Link to="/participantes">Ver todos os cartões</Link>
            </Button>
          )}
        </div>
      </section>

      <section
        aria-labelledby="leaderboard-title"
        className="rounded-2xl border-2 border-foreground bg-card p-5 shadow-pop sm:p-6"
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="leaderboard-title" className="text-2xl font-extrabold">
            Leaderboard
          </h2>
          <span className="text-sm font-semibold text-muted-foreground">Top 5</span>
        </div>

        {isLoading || (user && !top) ? (
          <p className="mt-6 rounded-xl bg-muted p-4 text-sm text-muted-foreground">A carregar…</p>
        ) : !user || !top ? (
          <LockedLeaderboard />
        ) : top.length === 0 ? (
          <p className="mt-6 rounded-xl bg-muted p-4 text-sm text-muted-foreground">
            Ainda não há participantes inscritos em nenhum bingo.
          </p>
        ) : (
          <ol className="mt-5 grid gap-2.5">
            {top.map((row, index) => (
              <li
                key={row.userId}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border-2 border-foreground bg-background px-3 py-2.5"
              >
                <span
                  className={cn(
                    "grid size-9 place-items-center rounded-full border-2 border-foreground font-display text-base font-extrabold",
                    RANK_CLASS[index] ?? "bg-card",
                  )}
                >
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{row.displayName}</p>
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
              </li>
            ))}
          </ol>
        )}

        {user && (
          <Button asChild variant="link" className="mt-4 px-0 text-base font-semibold">
            <Link to="/participantes">
              Mostrar mais <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        )}
      </section>
    </div>
  );
}

function LockedLeaderboard() {
  return (
    <div className="mt-5 rounded-xl border-2 border-dashed border-foreground bg-background p-5">
      <Lock aria-hidden="true" className="size-6" />
      <p className="mt-3 font-semibold">A classificação é só para membros.</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Entre ou crie conta para ver quem lidera e os cartões dos participantes.
      </p>
      <Button asChild className="mt-4 border-2 border-foreground">
        <Link to="/auth">Entrar ou criar conta</Link>
      </Button>
    </div>
  );
}
