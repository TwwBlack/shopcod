import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { getWorkspace, type Workspace } from "@/lib/workspace.functions";

export const workspaceKey = ["workspace"] as const;

export function useWorkspace() {
  const fetchWorkspace = useServerFn(getWorkspace);
  return useQuery<Workspace>({
    queryKey: workspaceKey,
    queryFn: () => fetchWorkspace({ data: undefined as never }),
    staleTime: 30_000,
    refetchInterval: 30_000,
  });
}

export function useRefreshWorkspace() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: workspaceKey });
}
