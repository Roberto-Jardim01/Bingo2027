import { useState } from "react";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { RouteError, RouteNotFound } from "@/components/route-states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { useCardAction } from "@/hooks/use-card-action";
import { supabase } from "@/integrations/supabase/client";
import { createInvite, revokeInvite } from "@/lib/actions";
import { adminBingoQuery } from "@/lib/queries";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/_authenticated/admin/bingos/$bingoId")({
  loader: async ({ context, params }) => {
    if (!UUID.test(params.bingoId)) throw notFound();
    const bingo = await context.queryClient.ensureQueryData(adminBingoQuery(params.bingoId));
    if (!bingo) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "Gerir bingo — Bingo 2027" },
      { name: "description", content: "Atividades, participantes e cartões deste bingo." },
      { property: "og:title", content: "Gerir bingo — Bingo 2027" },
      { property: "og:description", content: "Atividades, participantes e cartões deste bingo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminBingoPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

type Change =
  | { kind: "enroll"; userId: string }
  | { kind: "enrollAll" }
  | { kind: "createInvite" }
  | { kind: "revokeInvite" }
  | { kind: "delete" };

function AdminBingoPage() {
  const { bingoId } = Route.useParams();
  const { data: bingo } = useSuspenseQuery(adminBingoQuery(bingoId));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const cardAction = useCardAction();
  const [selectedUser, setSelectedUser] = useState("");

  const change = useMutation({
    mutationFn: async (next: Change): Promise<string> => {
      if (next.kind === "enroll") {
        const { error } = await supabase.rpc("enroll_participant", {
          _bingo_id: bingoId,
          _user_id: next.userId,
        });
        if (error) throw new Error(error.message);
        return "Participante inscrito.";
      }
      if (next.kind === "enrollAll") {
        const { data, error } = await supabase.rpc("enroll_all_participants", {
          _bingo_id: bingoId,
        });
        if (error) throw new Error(error.message);
        return data === 0
          ? "Não havia participantes por inscrever."
          : `${data} ${data === 1 ? "participante inscrito" : "participantes inscritos"}.`;
      }
      if (next.kind === "createInvite") {
        await createInvite(bingoId);
        return "Link de convite criado.";
      }
      if (next.kind === "revokeInvite") {
        await revokeInvite(bingoId);
        return "Link desativado. Quem o tiver já não consegue entrar.";
      }
      const { error } = await supabase.from("bingos").delete().eq("id", bingoId);
      if (error) throw new Error(error.message);
      return "Bingo apagado.";
    },
    onSuccess: async (message, next) => {
      toast.success(message);
      setSelectedUser("");
      if (next.kind === "delete") {
        await navigate({ to: "/admin" });
        queryClient.removeQueries({ queryKey: ["admin", "bingo", bingoId] });
      }
      await queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(error.message),
  });

  if (!bingo) return <RouteNotFound />;

  const enrolled = new Set(bingo.cards.map((c) => c.userId));
  const available = bingo.profiles.filter((p) => !enrolled.has(p.id));
  const inviteUrl = bingo.inviteToken
    ? `${window.location.origin}/convite/${bingo.inviteToken}`
    : null;
  const ready = bingo.activities.length === bingo.size * bingo.size;

  async function copyInvite() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast.success("Link copiado.");
    } catch {
      toast.error("Não foi possível copiar. Selecione o link e copie-o à mão.");
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link to="/admin" className="text-sm font-semibold underline underline-offset-2">
        ← Gestão
      </Link>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <h1 className="text-4xl font-extrabold">{bingo.name}</h1>
          <p className="mt-1 text-muted-foreground">
            Cartão {bingo.size}x{bingo.size}
            {bingo.description ? ` · ${bingo.description}` : ""}
          </p>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="sm">
              Apagar bingo
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Apagar “{bingo.name}”?</AlertDialogTitle>
              <AlertDialogDescription>
                Todos os cartões e marcações deste bingo são apagados. Não é possível desfazer.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Manter</AlertDialogCancel>
              <AlertDialogAction onClick={() => change.mutate({ kind: "delete" })}>
                Apagar bingo
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <section aria-labelledby="invite-title" className="mt-10">
        <h2 id="invite-title" className="text-2xl font-extrabold">
          Convite por link
        </h2>
        <div className="mt-4 rounded-xl border-2 border-foreground bg-card p-4">
          {inviteUrl ? (
            <>
              <p className="text-sm text-muted-foreground">
                Envie este link a quem quer convidar. A pessoa cria conta (ou entra) e fica com o
                seu cartão neste bingo. O link serve para várias pessoas até o desativar.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Input
                  readOnly
                  aria-label="Link de convite"
                  value={inviteUrl}
                  onFocus={(event) => event.currentTarget.select()}
                  className="min-w-56 flex-1 font-mono text-xs"
                />
                <Button onClick={() => void copyInvite()}>Copiar link</Button>
                <Button
                  variant="outline"
                  disabled={change.isPending}
                  onClick={() => change.mutate({ kind: "revokeInvite" })}
                >
                  Desativar link
                </Button>
              </div>
            </>
          ) : (
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <p className="text-sm text-muted-foreground">
                {ready
                  ? "Crie um link para convidar pessoas que ainda não têm conta. Quem o abrir cria conta e entra neste bingo."
                  : `Este bingo precisa de ${bingo.size * bingo.size} atividades antes de poder convidar pessoas.`}
              </p>
              <Button
                disabled={!ready || change.isPending}
                onClick={() => change.mutate({ kind: "createInvite" })}
              >
                Criar link de convite
              </Button>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="participants-title" className="mt-10">
        <h2 id="participants-title" className="text-2xl font-extrabold">
          Participantes e cartões
        </h2>

        <div className="mt-4 flex flex-wrap items-end gap-2 rounded-xl border-2 border-foreground bg-card p-4">
          <div className="min-w-48 flex-1">
            <Select value={selectedUser} onValueChange={setSelectedUser}>
              <SelectTrigger aria-label="Participante a inscrever">
                <SelectValue
                  placeholder={
                    available.length === 0 ? "Todos já estão inscritos" : "Escolher participante"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {available.map((profile) => (
                  <SelectItem key={profile.id} value={profile.id}>
                    {profile.displayName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            disabled={!selectedUser || change.isPending}
            onClick={() => change.mutate({ kind: "enroll", userId: selectedUser })}
          >
            Inscrever
          </Button>
          <Button
            variant="outline"
            disabled={change.isPending}
            onClick={() => change.mutate({ kind: "enrollAll" })}
          >
            Inscrever todos
          </Button>
        </div>

        {bingo.cards.length === 0 ? (
          <p className="mt-4 rounded-xl border-2 border-dashed border-border p-5 text-muted-foreground">
            Ainda ninguém está inscrito neste bingo.
          </p>
        ) : (
          <ul className="mt-4 grid gap-2.5">
            {bingo.cards.map((card) => (
              <li
                key={card.id}
                className="grid gap-3 rounded-xl border-2 border-foreground bg-card px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold">{card.participant}</p>
                  <p className="text-sm text-muted-foreground">
                    {card.done} de {card.total} concluídos
                    {card.pending > 0 ? ` · ${card.pending} pendentes` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-sm font-semibold">
                    <Switch
                      checked={card.frozen}
                      disabled={cardAction.isPending}
                      onCheckedChange={(frozen) =>
                        cardAction.mutate({ kind: "freezeCard", cardId: card.id, frozen })
                      }
                    />
                    Congelado
                  </label>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/cartoes/$cardId" params={{ cardId: card.id }}>
                      Abrir cartão
                    </Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="activities-title" className="mt-12">
        <h2 id="activities-title" className="text-2xl font-extrabold">
          Atividades ({bingo.activities.length})
        </h2>
        <ol className="mt-4 grid list-inside list-decimal gap-1.5 sm:grid-cols-2">
          {bingo.activities.map((activity) => (
            <li key={activity.id} className="rounded-lg bg-muted px-3 py-2 text-sm">
              {activity.title}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
