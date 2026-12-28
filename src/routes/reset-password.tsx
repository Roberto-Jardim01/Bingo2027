import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nova palavra-passe — Bingo 2027" },
      { name: "description", content: "Defina uma nova palavra-passe para a sua conta." },
      { property: "og:title", content: "Nova palavra-passe — Bingo 2027" },
      { property: "og:description", content: "Defina uma nova palavra-passe para a sua conta." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Read the link type before the session is picked up from the address.
    const isRecovery = window.location.hash.includes("type=recovery");
    void supabase.auth.getSession().then(({ data }) => {
      setState(isRecovery || data.session ? "ready" : "invalid");
    });
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error("Não foi possível alterar a palavra-passe. Peça uma nova ligação.");
      return;
    }
    toast.success("Palavra-passe alterada.");
    await navigate({ to: "/meus-bingos" });
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <div className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-pop">
        <h1 className="text-3xl font-extrabold">Nova palavra-passe</h1>
        {state === "invalid" ? (
          <>
            <p className="mt-4 text-muted-foreground">
              Esta ligação é inválida ou expirou. Peça uma nova na página de entrada.
            </p>
            <Button asChild className="mt-5">
              <Link to="/auth">Ir para a entrada</Link>
            </Button>
          </>
        ) : (
          <form onSubmit={(event) => void handleSubmit(event)} className="mt-6 grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="new-password">Nova palavra-passe</Label>
              <Input
                id="new-password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={busy || state !== "ready"} className="h-10">
              Guardar palavra-passe
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
