import { ErrorBoundary } from "@/components/ErrorBoundary";
import { colors } from "@/constants/colors";
import { CampusProvider, readCampusPreferences } from "@/context/CampusContext";
import {
  createCampusQueryClient,
  restoreCampusCatalog,
} from "@/lib/campusQueryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

export { ErrorFallback as ErrorBoundary } from "@/components/ErrorBoundary";

export default function RootLayout() {
  const [queryClient] = useState(createCampusQueryClient);
  const [preferences, setPreferences] = useState<Awaited<
    ReturnType<typeof readCampusPreferences>
  > | null>(null);
  useEffect(() => {
    let active = true;
    void Promise.all([
      readCampusPreferences(),
      restoreCampusCatalog(queryClient),
    ]).then(([saved]) => {
      if (active) setPreferences(saved);
    });
    return () => {
      active = false;
    };
  }, [queryClient]);

  if (!preferences) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator
          color={colors.brand}
          accessibilityLabel="Loading saved campus data"
        />
      </View>
    );
  }

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <CampusProvider initialPreferences={preferences}>
          <Stack>
            <Stack.Screen
              name="(tabs)"
              options={{ headerShown: false, title: "BC Maps" }}
            />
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

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
  },
});
