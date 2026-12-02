import { getBuildings, getBuildingById } from "@/api/building";
import { CampusBuilding } from "@/types/campus";
import { getSavedPlaces } from "@/api/savedPlaces";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export const campusKeys = {
  buildings: ["buildings"] as const,
  building: (id: string) => ["building", id] as const,
  savedPlaces: ["savedPlaces"] as const,
};

export function useBuildingsQuery() {
  return useQuery({
    queryKey: campusKeys.buildings,
    queryFn: getBuildings,
  });
}

export function useBuildingQuery(id?: string) {
  const queryClient = useQueryClient();
  const normalizedId = id?.trim();

  return useQuery({
    queryKey: campusKeys.building(normalizedId ?? ""),
    enabled: Boolean(normalizedId),
    queryFn: () => getBuildingById(normalizedId!),
    initialData: () => {
      if (!normalizedId) return undefined;
      return queryClient
        .getQueryData<CampusBuilding[]>(campusKeys.buildings)
        ?.find((b) => b.id.toLowerCase() === normalizedId.toLowerCase());
    },
  });
}

export function useSavedPlacesQuery() {
  return useQuery({
    queryKey: campusKeys.savedPlaces,
    queryFn: getSavedPlaces,
  });
}
