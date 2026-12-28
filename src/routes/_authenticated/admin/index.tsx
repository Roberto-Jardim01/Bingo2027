import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCardAction } from "@/hooks/use-card-action";
import { supabase } from "@/integrations/supabase/client";
import { setAdminRole } from "@/lib/actions";
import { BINGO_SIZES, parseActivities, validateBingoDraft } from "@/lib/bingo";
import { adminBingosQuery, adminsQuery, pendingQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(pendingQuery),
      context.queryClient.ensureQueryData(adminBingosQuery),
      context.queryClient.ensureQueryData(adminsQuery),
    ]),
  head: () => ({
    meta: [
      { title: "Gestão — Bingo 2027" },
      { name: "description", content: "Painel de gestão dos bingos e dos cartões dos participantes." },
      { property: "og:title", content: "Gestão — Bingo 2027" },
      {
        property: "og:description",
        content: "Painel de gestão dos bingos e dos cartões dos participantes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

async function createBingo(draft: {
  name: string;
  description: string;
  size: number;
  activities: string[];
}): Promise<string> {
  const { data: bingo, error } = await supabase
    .from("bingos")
    .insert({ name: draft.name.trim(), description: draft.description.trim(), size: draft.size })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const { error: activitiesError } = await supabase
    .from("bingo_activities")
    .insert(draft.activities.map((title) => ({ bingo_id: bingo.id, title })));
  if (activitiesError) {
    await supabase.from("bingos").delete().eq("id", bingo.id);
    throw new Error(activitiesError.message);
  }
  const { data: auth } = await supabase.auth.getUser();
  if (auth.user) {
    const { error: enrollError } = await supabase.rpc("enroll_participant", {
      _bingo_id: bingo.id,
      _user_id: auth.user.id,
    });
    if (enrollError) throw new Error(enrollError.message);
  }
  return bingo.id;
}

function AdminPage() {
  const { data: pending } = useSuspenseQuery(pendingQuery);
  const { data: bingos } = useSuspenseQuery(adminBingosQuery);
  const action = useCardAction();

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-4xl font-extrabold">Gestão</h1>
      <p className="mt-2 text-muted-foreground">
        Crie bingos, inscreva participantes e valide as marcações pendentes.
      </p>

      <section aria-labelledby="pending-title" className="mt-10">
        <h2 id="pending-title" className="text-2xl font-extrabold">
          Pendentes de aprovação
        </h2>
        {pending.length === 0 ? (
          <p className="mt-4 rounded-xl border-2 border-dashed border-border p-5 text-muted-foreground">
            Não há bingos pendentes.
          </p>
        ) : (
          <ul className="mt-4 grid gap-2.5">
            {pending.map((row) => (
              <li
                key={row.cellId}
                className="grid gap-3 rounded-xl border-2 border-foreground bg-warning/30 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="font-semibold">{row.activity}</p>
                  <p className="text-sm text-muted-foreground">
                    {row.participant} · {row.bingoName}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={action.isPending}
                    className="bg-success text-success-foreground hover:bg-success/90"
                    onClick={() =>
                      action.mutate({ kind: "setStatus", cellId: row.cellId, status: "done" })
                    }
                  >
                    Validar
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={action.isPending}
                    onClick={() =>
                      action.mutate({ kind: "setStatus", cellId: row.cellId, status: "empty" })
                    }
                  >
                    Cancelar
                  </Button>
                  {row.cardId && (
                    <Button asChild size="sm" variant="outline">
                      <Link to="/cartoes/$cardId" params={{ cardId: row.cardId }}>
                        Ver cartão
                      </Link>
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="bingos-title" className="mt-12">
        <h2 id="bingos-title" className="text-2xl font-extrabold">
          Bingos
        </h2>
        {bingos.length === 0 ? (
          <p className="mt-4 rounded-xl border-2 border-dashed border-border p-5 text-muted-foreground">
            Ainda não criou nenhum bingo.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {bingos.map((bingo) => (
              <li key={bingo.id}>
                <Link
                  to="/admin/bingos/$bingoId"
                  params={{ bingoId: bingo.id }}
                  className="block rounded-xl border-2 border-foreground bg-card p-4 shadow-pop-sm transition-transform hover:-translate-y-0.5"
                >
                  <p className="truncate text-lg font-extrabold">{bingo.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {bingo.size}x{bingo.size} · {bingo.participants}{" "}
                    {bingo.participants === 1 ? "participante" : "participantes"}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <NewBingoForm />

      <ManageAdminsSection />
    </div>
  );
}

function ManageAdminsSection() {
  const queryClient = useQueryClient();
  const { data: admins } = useSuspenseQuery(adminsQuery);
  const [email, setEmail] = useState("");

  const toggle = useMutation({
    mutationFn: ({ targetEmail, isAdmin }: { targetEmail: string; isAdmin: boolean }) =>
      setAdminRole(targetEmail, isAdmin),
    onSuccess: async (_, vars) => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      toast.success(
        vars.isAdmin ? "Administrador adicionado." : "Administrador removido.",
      );
      if (vars.isAdmin) setEmail("");
    },
    onError: (error) => toast.error(error.message),
  });

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim()) return;
    toggle.mutate({ targetEmail: email, isAdmin: true });
  }

  return (
    <section aria-labelledby="admins-title" className="mt-12">
      <h2 id="admins-title" className="text-2xl font-extrabold">
        Administradores
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Adicione o administrador do próximo ano (precisa de já ter conta criada) ou remova os anteriores.
      </p>

      <ul className="mt-4 grid gap-2.5">
        {admins.map((admin) => (
          <li
            key={admin.userId}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-foreground bg-card px-4 py-3"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold">{admin.displayName}</p>
              <p className="truncate text-sm text-muted-foreground">{admin.email}</p>
            </div>
            {admins.length > 1 && (
              <Button
                size="sm"
                variant="outline"
                disabled={toggle.isPending}
                onClick={() => toggle.mutate({ targetEmail: admin.email, isAdmin: false })}
              >
                Remover
              </Button>
            )}
          </li>
        ))}
      </ul>

      <form
        onSubmit={handleAdd}
        className="mt-4 flex flex-wrap items-end gap-3 rounded-2xl border-2 border-foreground bg-card p-4 shadow-pop-sm"
      >
        <div className="grid min-w-0 flex-1 gap-1.5">
          <Label htmlFor="admin-email">Email do novo administrador</Label>
          <Input
            id="admin-email"
            type="email"
            required
            placeholder="amigo@exemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={toggle.isPending} className="h-10">
          Tornar admin
        </Button>
      </form>
    </section>
  );
}

function NewBingoForm() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [size, setSize] = useState(5);
  const [text, setText] = useState("");
  const activities = parseActivities(text);
  const needed = size * size;

  const create = useMutation({
    mutationFn: createBingo,
    onSuccess: async (bingoId) => {
      await queryClient.invalidateQueries();
      toast.success("Bingo criado.");
      await navigate({ to: "/admin/bingos/$bingoId", params: { bingoId } });
    },
    onError: (error) => toast.error(error.message),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validateBingoDraft({ name, size, activities });
    if (problem) {
      toast.error(problem);
      return;
    }
    create.mutate({ name, description, size, activities });
  }

  return (
    <section aria-labelledby="new-bingo-title" className="mt-12">
      <h2 id="new-bingo-title" className="text-2xl font-extrabold">
        Novo bingo
      </h2>
      <form
        onSubmit={handleSubmit}
        className="mt-4 grid gap-4 rounded-2xl border-2 border-foreground bg-card p-5 shadow-pop"
      >
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
          <div className="grid gap-1.5">
            <Label htmlFor="bingo-name">Nome</Label>
            <Input
              id="bingo-name"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="bingo-size">Tamanho do cartão</Label>
            <Select value={String(size)} onValueChange={(value) => setSize(Number(value))}>
              <SelectTrigger id="bingo-size">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BINGO_SIZES.map((s) => (
                  <SelectItem key={s} value={String(s)}>
                    {s}x{s} ({s * s} atividades)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="bingo-description">Descrição (opcional)</Label>
          <Input
            id="bingo-description"
            maxLength={200}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="bingo-activities">Atividades, uma por linha</Label>
          <Textarea
            id="bingo-activities"
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <p
            className={
              activities.length === needed
                ? "text-sm font-semibold text-success"
                : "text-sm text-muted-foreground"
            }
          >
            {activities.length} de {needed} atividades
          </p>
        </div>
        <Button type="submit" disabled={create.isPending} className="h-10 justify-self-start">
          Criar bingo
        </Button>
      </form>
    </section>
  );
}
