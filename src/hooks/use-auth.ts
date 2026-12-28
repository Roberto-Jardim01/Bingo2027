import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { authQuery } from "@/lib/queries";

/**
 * Who is signed in, for showing or hiding controls. Access itself is enforced by the database.
 * The session only exists in the browser, so the first render always reports "loading", as the
 * server did, even when the session was already read by a component that mounted earlier.
 */
export function useAuth() {
  const { data, isPending } = useQuery(authQuery);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return { user: null, isLoading: true };
  return { user: data ?? null, isLoading: isPending };
}
