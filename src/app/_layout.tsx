import { ErrorBoundary } from "@/components/ErrorBoundary";
import { CampusProvider } from "@/context/CampusContext";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { useState } from "react";

export { ErrorFallback as ErrorBoundary } from "@/components/ErrorBoundary";

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5, // 5 min
            retry: 1,
          },
        },
      }),
  );

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <CampusProvider>
          <Stack>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="building/[id]"
              options={{ title: "Building" }}
            />
            <Stack.Screen
              name="navigate/[roomId]"
              options={{ title: "Directions" }}
            />
            <Stack.Screen
              name="place/new"
              options={{
                presentation: "modal",
                headerShown: false,
                animation: "slide_from_bottom",
              }}
            />
            <Stack.Screen
              name="report"
              options={{
                presentation: "modal",
                headerShown: false,
                animation: "slide_from_bottom",
              }}
            />
          </Stack>
        </CampusProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
