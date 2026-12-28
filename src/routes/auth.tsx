import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { pendingInvite } from "@/lib/invite";

export const Route = createFileRoute("/auth")({
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    const token = pendingInvite();
    if (token) throw redirect({ to: "/convite/$token", params: { token } });
    throw redirect({ to: "/meus-bingos" });
  },
  head: () => ({
    meta: [
      { title: "Entrar — Bingo 2027" },
      { name: "description", content: "Entre ou crie conta para marcar os seus bingos." },
      { property: "og:title", content: "Entrar — Bingo 2027" },
      { property: "og:description", content: "Entre ou crie conta para marcar os seus bingos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

const TITLES: Record<Mode, string> = {
  signin: "Entrar",
  signup: "Criar conta",
  forgot: "Recuperar palavra-passe",
};

function translate(message: string): string {
  if (message.includes("Invalid login credentials")) return "Email ou palavra-passe incorretos.";
  if (message.includes("Email not confirmed")) return "Confirme o seu email antes de entrar.";
  if (message.includes("already registered")) return "Já existe uma conta com este email.";
  if (message.toLowerCase().includes("password")) {
    return "Escolha uma palavra-passe mais forte (pelo menos 6 caracteres).";
  }
  return "Não foi possível concluir o pedido. Tente novamente.";
}

function GoogleLogo() {
  return (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [invited, setInvited] = useState(false);

  // A visitor who came from an invite link most likely needs a new account.
  useEffect(() => {
    if (!pendingInvite()) return;
    setInvited(true);
    setMode("signup");
  }, []);

  /** Back to the invite the visitor opened, or to their bingos. */
  async function goHome() {
    const token = pendingInvite();
    if (token) await navigate({ to: "/convite/$token", params: { token } });
    else await navigate({ to: "/meus-bingos" });
  }

  function returnUrl(): string {
    const token = pendingInvite();
    return token ? `${window.location.origin}/convite/${token}` : window.location.origin;
  }

  function switchMode(next: Mode) {
    setMode(next);
    setNotice(null);
  }

  async function handleOAuth(provider: "google" | "lovable") {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: returnUrl(),
    });
    if ("error" in result && result.error) {
      toast.error("Não foi possível iniciar sessão. Tente novamente.");
      setBusy(false);
      return;
    }
    if ("redirected" in result && result.redirected) return;
    await goHome();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await goHome();
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: returnUrl(),
            data: { display_name: name.trim() },
          },
        });
        if (error) throw error;
        if (data.session) {
          await goHome();
        } else {
          setNotice("Enviámos um email de confirmação. Abra a ligação nesse email para entrar.");
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setNotice("Se existir uma conta com este email, enviámos uma ligação para a recuperar.");
      }
    } catch (error) {
      toast.error(translate(error instanceof Error ? error.message : ""));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <div className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-pop">
        <h1 className="text-3xl font-extrabold">{TITLES[mode]}</h1>
        {invited && mode !== "forgot" && (
          <p className="mt-3 rounded-lg border-2 border-foreground bg-warning px-3 py-2 text-sm font-semibold text-warning-foreground">
            Foi convidado para um bingo. Crie conta ou entre para aceitar o convite.
          </p>
        )}

        {mode !== "forgot" && (
          <>
            <div className="mt-6 grid gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => void handleOAuth("google")}
                className="h-10 w-full gap-2.5 border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F] [&_svg]:size-[18px]"
              >
                <GoogleLogo />
                Continuar com Google
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => void handleOAuth("lovable")}
                className="h-10 w-full gap-2.5 px-3 text-sm font-medium [&_svg]:size-[18px]"
              >
                <LovableMark />
                Continuar com Lovable
              </Button>
            </div>
            <p className="my-5 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              ou com email
            </p>
          </>
        )}

        <form onSubmit={(event) => void handleSubmit(event)} className={mode === "forgot" ? "mt-6 grid gap-4" : "grid gap-4"}>
          {mode === "signup" && (
            <div className="grid gap-1.5">
              <Label htmlFor="name">Nome</Label>
              <Input
                id="name"
                required
                maxLength={60}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {mode !== "forgot" && (
            <div className="grid gap-1.5">
              <Label htmlFor="password">Palavra-passe</Label>
              <Input
                id="password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}
          {notice && (
            <p role="status" className="rounded-lg bg-muted p-3 text-sm">
              {notice}
            </p>
          )}
          <Button type="submit" disabled={busy} className="h-10">
            {mode === "signin"
              ? "Entrar"
              : mode === "signup"
                ? "Criar conta"
                : "Enviar ligação de recuperação"}
          </Button>
        </form>

        <div className="mt-5 grid gap-1 text-sm">
          {mode === "signin" && (
            <>
              <button type="button" className="text-left font-semibold underline underline-offset-2" onClick={() => switchMode("signup")}>
                Ainda não tem conta? Criar conta
              </button>
              <button type="button" className="text-left text-muted-foreground underline underline-offset-2" onClick={() => switchMode("forgot")}>
                Esqueceu-se da palavra-passe?
              </button>
            </>
          )}
          {mode !== "signin" && (
            <button type="button" className="text-left font-semibold underline underline-offset-2" onClick={() => switchMode("signin")}>
              Já tem conta? Entrar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
