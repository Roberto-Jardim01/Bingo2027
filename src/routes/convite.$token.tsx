import { useEffect } from "react";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { RouteError } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { acceptInvite } from "@/lib/actions";
import { forgetInvite, isInviteToken, rememberInvite } from "@/lib/invite";
import { inviteQuery } from "@/lib/queries";

export const Route = createFileRoute("/convite/$token")({
  loader: async ({ context, params }) => {
    if (!isInviteToken(params.token)) throw notFound();
    const invite = await context.queryClient.ensureQueryData(inviteQuery(params.token));
    if (!invite) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "Convite — Bingo 2027" },
      { name: "description", content: "Foi convidado para um bingo. Crie conta para participar." },
      { property: "og:title", content: "Convite — Bingo 2027" },
      {
        property: "og:description",
        content: "Foi convidado para um bingo. Crie conta para participar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: InvitePage,
  errorComponent: RouteError,
  notFoundComponent: InviteInvalid,
});

function InviteInvalid() {
  useEffect(() => forgetInvite(), []);
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-3xl font-extrabold">Este convite já não é válido</h1>
      <p className="mt-3 text-muted-foreground">
        O link foi desativado ou está incompleto. Peça um novo link ao administrador do bingo.
      </p>
      <Button asChild className="mt-6">
        <Link to="/">Voltar ao início</Link>
      </Button>
    </div>
  );
}

function InvitePage() {
  const { token } = Route.useParams();
  const { data: invite } = useSuspenseQuery(inviteQuery(token));
  const { user, isLoading } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // A visitor without a session comes back here after signing in.
  useEffect(() => {
    if (isLoading) return;
    if (user) forgetInvite();
    else rememberInvite(token);
  }, [isLoading, user, token]);

  const join = useMutation({
    mutationFn: () => acceptInvite(token),
    onSuccess: async (cardId) => {
      forgetInvite();
      await queryClient.invalidateQueries();
      toast.success("Já está neste bingo. Este é o seu cartão.");
      await navigate({ to: "/cartoes/$cardId", params: { cardId } });
    },
    onError: (error) => toast.error(error.message),
  });

  if (!invite) return <InviteInvalid />;

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-pop">
        <p className="inline-block rounded-full border-2 border-foreground bg-warning px-3 py-1 text-xs font-bold uppercase tracking-wide text-warning-foreground">
          Convite
        </p>
        <h1 className="mt-4 text-4xl font-extrabold">{invite.bingoName}</h1>
        <p className="mt-1 text-sm font-semibold text-muted-foreground">
          Cartão {invite.size}x{invite.size}
        </p>
        {invite.bingoDescription && (
          <p className="mt-3 text-muted-foreground">{invite.bingoDescription}</p>
        )}

        <div className="mt-6">
          {isLoading ? null : user ? (
            <>
              <p className="text-sm text-muted-foreground">
                Ao juntar-se recebe o seu próprio cartão, com as atividades baralhadas.
              </p>
              <Button
                size="lg"
                className="mt-4 w-full border-2 border-foreground shadow-pop-sm"
                disabled={join.isPending}
                onClick={() => join.mutate()}
              >
                Juntar-me a este bingo
              </Button>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Para participar precisa de uma conta. Depois de a criar volta a esta página para
                aceitar o convite.
              </p>
              <Button
                asChild
                size="lg"
                className="mt-4 w-full border-2 border-foreground shadow-pop-sm"
              >
                <Link to="/auth" onClick={() => rememberInvite(token)}>
                  Criar conta ou entrar
                </Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
