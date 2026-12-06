import { campusKeys } from "@/hooks/useCampusQueries";
import type { CampusBuilding } from "@/types/campus";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryCache, QueryClient } from "@tanstack/react-query";

const catalogKey = `bc-maps:buildings:v1:${process.env.EXPO_PUBLIC_SUPABASE_URL}`;

function isCatalog(value: unknown): value is CampusBuilding[] {
  return (
    Array.isArray(value) &&
    value.every(
      (building) =>
        building &&
        [
          building.id,
          building.code,
          building.name,
          building.category,
          building.hours,
          building.walk_time,
        ].every((field) => typeof field === "string") &&
        Array.isArray(building.floors) &&
        building.floors.every(Number.isFinite) &&
        Array.isArray(building.tags) &&
        building.tags.every((tag: unknown) => typeof tag === "string") &&
        Array.isArray(building.rooms) &&
        building.rooms.every(
          (room: CampusBuilding["rooms"][number]) =>
            room &&
            [room.id, room.name, room.number, room.type].every(
              (field) => typeof field === "string",
            ) &&
            Number.isFinite(room.floor) &&
            typeof room.is_accessible === "boolean",
        ),
    )
  );
}

export function createCampusQueryClient() {
  const client = new QueryClient({
    queryCache: new QueryCache({
      onSuccess(data, query) {
        if (
          query.queryKey.length === 1 &&
          query.queryKey[0] === campusKeys.buildings[0]
        ) {
          void AsyncStorage.setItem(catalogKey, JSON.stringify(data)).catch(
            () => {},
          );
        }
      },
    }),
    defaultOptions: { queries: { staleTime: 5 * 60 * 1000, retry: 1 } },
  });
  client.setQueryDefaults(campusKeys.buildings, { gcTime: Infinity });
  return client;
}

export async function restoreCampusCatalog(client: QueryClient) {
  try {
    const stored = await AsyncStorage.getItem(catalogKey);
    if (stored === null) return;
    const data: unknown = JSON.parse(stored);
    if (
      isCatalog(data) &&
      client.getQueryData(campusKeys.buildings) === undefined
    ) {
      client.setQueryData(campusKeys.buildings, data, { updatedAt: 1 });
    }
  } catch {
    return;
  }
}
