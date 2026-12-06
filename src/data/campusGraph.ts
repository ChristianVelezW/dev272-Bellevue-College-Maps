import campusPaths from "@/data/campus-paths.json";
import { buildGraph } from "@/utils/graph";

export const mainCampusEntranceBuildingId = "D";

export const { graph: campusGraph } = buildGraph(campusPaths);

export const campusEntrances = [...campusGraph.nodes.values()].filter(
  (node) => node.entrance,
);

export function getBuildingEntrance(buildingId: string) {
  const doors = campusEntrances.filter(
    (node) => node.entrance?.buildingId === buildingId,
  );
  return (doors.find((node) => node.entrance?.accessible) ?? doors[0])
    ?.coordinate;
}

export const campusWalkways = campusPaths.features.flatMap(({ geometry }) => {
  const { coordinates } = geometry;
  if (geometry.type !== "LineString" || !coordinates.every(Array.isArray))
    return [];
  return [
    coordinates.map(([longitude, latitude]) => ({ latitude, longitude })),
  ];
});
