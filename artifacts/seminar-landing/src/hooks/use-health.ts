import { useQuery } from "@tanstack/react-query";

// A minimal hook to satisfy the requirement of wiring up GET endpoints.
// This hits the public health check endpoint provided by the monorepo scaffold.
export function useHealthCheck() {
  return useQuery({
    queryKey: ["/api/healthz"],
    queryFn: async () => {
      const res = await fetch("/api/healthz");
      if (!res.ok) throw new Error("Failed to fetch health status");
      return await res.json();
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}
