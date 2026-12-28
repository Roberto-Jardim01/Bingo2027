import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

const navLink =
  "rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground data-[status=active]:bg-foreground data-[status=active]:text-background";

export function SiteHeader() {
  const { user, isLoading } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="border-b-2 border-foreground bg-card">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Link to="/" aria-label="Bingo 2027 — início" className="shrink-0">
          <Logo />
        </Link>
        <nav aria-label="Principal" className="order-3 flex w-full flex-wrap gap-1 sm:order-none sm:w-auto sm:flex-1">
          <Link to="/" className={navLink} activeOptions={{ exact: true }}>
            Início
          </Link>
          {user && (
            <>
              <Link to="/meus-bingos" className={navLink}>
                Meus Bingos
              </Link>
              <Link to="/historico" className={navLink}>
                Histórico
              </Link>
              {user.isAdmin && (
                <Link to="/admin" className={navLink}>
                  Gestão
                </Link>
              )}
              <Link to="/perfil" className={navLink}>
                Perfil
              </Link>
            </>
          )}
        </nav>
        <div className="ml-auto flex min-w-0 items-center gap-3">
          {isLoading ? null : user ? (
            <>
              <span className="hidden max-w-48 truncate text-sm text-muted-foreground md:inline">
                {user.email}
              </span>
              <Button variant="outline" size="sm" onClick={() => void handleSignOut()}>
                Sair
              </Button>
            </>
          ) : (
            <Button asChild size="sm">
              <Link to="/auth">Entrar</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
