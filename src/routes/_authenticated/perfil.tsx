import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Camera, LogOut, Trash2, User } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import {
  deleteOwnAccount,
  removeAvatar,
  updateOwnProfile,
  uploadAvatar,
} from "@/lib/actions";
import { compressAvatar } from "@/lib/image-compress";
import { authQuery, profileQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/perfil")({
  loader: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(authQuery);
    if (!user) return;
    await context.queryClient.ensureQueryData(profileQuery(user.id));
  },
  head: () => ({
    meta: [
      { title: "Perfil — Bingo 2027" },
      { name: "description", content: "Gerir o seu perfil, foto e conta no Bingo 2027." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ProfilePage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("pt-PT", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function ProfilePage() {
  const { user } = useAuth();
  if (!user) return null;
  return <ProfileContent userId={user.id} email={user.email} isAdmin={user.isAdmin} />;
}

function ProfileContent({
  userId,
  email,
  isAdmin,
}: {
  userId: string;
  email: string;
  isAdmin: boolean;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { data: profile } = useSuspenseQuery(profileQuery(userId));

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio);
  const [emoji, setEmoji] = useState(profile.emoji);
  const [newEmail, setNewEmail] = useState(email);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [avatarBusy, setAvatarBusy] = useState(false);

  const saveProfile = useMutation({
    mutationFn: () =>
      updateOwnProfile(userId, {
        display_name: displayName.trim().slice(0, 60),
        bio: bio.trim().slice(0, 160),
        emoji: emoji.trim().slice(0, 8),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["profile", userId] });
      await queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      toast.success("Perfil atualizado.");
    },
    onError: (err) => toast.error(err.message),
  });

  async function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setAvatarBusy(true);
    try {
      const compressed = await compressAvatar(file, 512, 0.85);
      await uploadAvatar(userId, compressed);
      await queryClient.invalidateQueries({ queryKey: ["profile", userId] });
      toast.success(
        `Foto atualizada (${formatBytes(file.size)} → ${formatBytes(compressed.size)}).`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar a foto.");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleRemoveAvatar() {
    setAvatarBusy(true);
    try {
      await removeAvatar(userId);
      await queryClient.invalidateQueries({ queryKey: ["profile", userId] });
      toast.success("Foto removida.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao remover a foto.");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleEmailChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = newEmail.trim();
    if (!trimmed || trimmed === email) return;
    const { error } = await supabase.auth.updateUser({ email: trimmed });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Enviámos um email de confirmação para o novo endereço.");
  }

  async function handlePasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword.length < 6) {
      toast.error("A palavra-passe deve ter pelo menos 6 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("As palavras-passe não coincidem.");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      toast.error(error.message);
      return;
    }
    setNewPassword("");
    setConfirmPassword("");
    toast.success("Palavra-passe atualizada.");
  }

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  async function handleDeleteAccount() {
    try {
      await deleteOwnAccount();
      await queryClient.cancelQueries();
      queryClient.clear();
      await supabase.auth.signOut();
      toast.success("Conta eliminada.");
      await navigate({ to: "/auth", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao eliminar a conta.");
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold">Perfil</h1>
          <p className="mt-1 text-muted-foreground">
            Gere os teus dados, foto de perfil e estatísticas.
          </p>
        </div>
        <Button variant="outline" onClick={() => void handleSignOut()} className="gap-2">
          <LogOut className="size-4" />
          Terminar sessão
        </Button>
      </div>

      {/* Resumo / Estatísticas */}
      <section aria-labelledby="stats-title" className="mt-8">
        <h2 id="stats-title" className="text-xl font-extrabold">
          Estatísticas
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border-2 border-foreground bg-card p-4 text-center shadow-pop-sm">
            <p className="text-2xl font-extrabold">{profile.stats.bingos}</p>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Bingos
            </p>
          </div>
          <div className="rounded-xl border-2 border-foreground bg-card p-4 text-center shadow-pop-sm">
            <p className="text-2xl font-extrabold">{profile.stats.done}</p>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Concluídas
            </p>
          </div>
          <div className="rounded-xl border-2 border-foreground bg-card p-4 text-center shadow-pop-sm">
            <p className="text-2xl font-extrabold">{profile.stats.lines}</p>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Linhas
            </p>
          </div>
          <div className="rounded-xl border-2 border-foreground bg-card p-4 text-center shadow-pop-sm">
            <p className="text-2xl font-extrabold">{profile.stats.score}</p>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Pontos
            </p>
          </div>
        </div>
      </section>

      {/* Foto + Dados do perfil */}
      <section
        aria-labelledby="profile-info-title"
        className="mt-8 rounded-2xl border-2 border-foreground bg-card p-5 shadow-pop"
      >
        <h2 id="profile-info-title" className="text-xl font-extrabold">
          Dados do perfil
        </h2>

        <div className="mt-4 flex flex-wrap items-center gap-4">
          <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-foreground bg-muted">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt="Foto de perfil"
                className="size-full object-cover"
              />
            ) : (
              <User className="size-9 text-muted-foreground" />
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleAvatarChange(e)}
            />
            <Button
              type="button"
              variant="outline"
              disabled={avatarBusy}
              onClick={() => fileInputRef.current?.click()}
              className="gap-2"
            >
              <Camera className="size-4" />
              {avatarBusy ? "A comprimir..." : "Alterar foto"}
            </Button>
            {profile.avatarUrl && (
              <Button
                type="button"
                variant="ghost"
                disabled={avatarBusy}
                onClick={() => void handleRemoveAvatar()}
                className="text-destructive hover:text-destructive"
              >
                Remover
              </Button>
            )}
          </div>
          <p className="w-full text-xs text-muted-foreground">
            A imagem é comprimida automaticamente (512×512 WebP) no teu browser antes de ser enviada.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveProfile.mutate();
          }}
          className="mt-6 grid gap-4"
        >
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
            <div className="grid gap-1.5">
              <Label htmlFor="display-name">Nome de exibição</Label>
              <Input
                id="display-name"
                required
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="emoji">Emoji favorito</Label>
              <Input
                id="emoji"
                maxLength={8}
                placeholder="🎯"
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="bio">Frase / bio curta</Label>
            <Textarea
              id="bio"
              rows={2}
              maxLength={160}
              placeholder="Vou ganhar o Bingo 2027!"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>

          <Button type="submit" disabled={saveProfile.isPending} className="justify-self-start">
            Guardar perfil
          </Button>
        </form>
      </section>

      {/* Meus cartões */}
      {profile.cards.length > 0 && (
        <section aria-labelledby="cards-title" className="mt-8">
          <h2 id="cards-title" className="text-xl font-extrabold">
            Os meus cartões
          </h2>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {profile.cards.map((card) => (
              <li key={card.id}>
                <Link
                  to="/cartoes/$cardId"
                  params={{ cardId: card.id }}
                  className="block rounded-xl border-2 border-foreground bg-card p-4 shadow-pop-sm transition-transform hover:-translate-y-0.5"
                >
                  <p className="truncate font-extrabold">{card.bingoName}</p>
                  <p className="text-sm text-muted-foreground">
                    {card.done}/{card.total} concluídas · {card.size}x{card.size}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Informação da conta & segurança */}
      <section
        aria-labelledby="account-title"
        className="mt-8 rounded-2xl border-2 border-foreground bg-card p-5 shadow-pop"
      >
        <h2 id="account-title" className="text-xl font-extrabold">
          Conta e segurança
        </h2>
        <div className="mt-3 grid gap-1 text-sm text-muted-foreground">
          <p>
            <strong className="text-foreground">Email atual:</strong> {email}
          </p>
          <p>
            <strong className="text-foreground">Conta criada em:</strong>{" "}
            {formatDate(profile.createdAt)}
          </p>
          <p>
            <strong className="text-foreground">Papel:</strong>{" "}
            {isAdmin ? "Administrador" : "Participante"}
          </p>
        </div>

        <form onSubmit={(e) => void handleEmailChange(e)} className="mt-6 grid gap-3">
          <Label htmlFor="new-email">Alterar email</Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id="new-email"
              type="email"
              required
              className="min-w-0 flex-1"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
            <Button type="submit" variant="outline">
              Atualizar email
            </Button>
          </div>
        </form>

        <form onSubmit={(e) => void handlePasswordChange(e)} className="mt-6 grid gap-3">
          <Label htmlFor="new-password">Alterar palavra-passe</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              id="new-password"
              type="password"
              minLength={6}
              placeholder="Nova palavra-passe"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Input
              id="confirm-password"
              type="password"
              minLength={6}
              placeholder="Confirmar palavra-passe"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <Button type="submit" variant="outline" className="justify-self-start">
            Atualizar palavra-passe
          </Button>
        </form>

        <div className="mt-8 border-t border-border pt-5">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm" className="gap-2">
                <Trash2 className="size-4" />
                Eliminar conta
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Eliminar conta?</AlertDialogTitle>
                <AlertDialogDescription>
                  Esta ação é permanente e vai apagar o teu perfil, cartões e marcações.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={() => void handleDeleteAccount()}>
                  Sim, eliminar conta
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </section>
    </div>
  );
}
