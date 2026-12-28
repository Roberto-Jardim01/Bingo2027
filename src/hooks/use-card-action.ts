import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { runCardAction } from "@/lib/actions";

export function useCardAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: runCardAction,
    onSuccess: () => queryClient.invalidateQueries(),
    onError: (error) => toast.error(error.message),
  });
}
