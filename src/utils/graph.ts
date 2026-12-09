import type { CampusGraph, PathNode } from "@/types/campus";
import { distanceMeters } from "@/utils/geo";

type Position = readonly [longitude: number, latitude: number, ...number[]];

export type CampusPathCollection = {
  type: string;
  features: readonly {
    type: string;
    geometry: { type: string; coordinates?: unknown } | null;
    properties?: {
      stairs?: unknown;
      buildingId?: unknown;
      accessible?: unknown;
    } | null;
  }[];
};

function isPosition(value: unknown): value is Position {
  return (
    Array.isArray(value) && value.length >= 2 && value.every(Number.isFinite)
  );
}

export function buildGraph(data: CampusPathCollection): {
  graph: CampusGraph;
  problems: string[];
} {
  const graph: CampusGraph = { nodes: new Map(), neighbors: new Map() };
  const byPosition = new Map<string, PathNode>();
  function walkwayNode([longitude, latitude]: Position) {
    const key = `${longitude},${latitude}`;
    let node = byPosition.get(key);
    if (!node) {
      const id = graph.nodes.size;
      node = { id, coordinate: { longitude, latitude } };
      byPosition.set(key, node);
      graph.nodes.set(id, node);
      graph.neighbors.set(id, []);
    }
    return node;
  }
  const problems: string[] = [];

  if (data.type !== "FeatureCollection") {
    return { graph, problems: ["Expected a GeoJSON FeatureCollection."] };
  }

  for (const [
    index,
    { type, geometry, properties },
  ] of data.features.entries()) {
    if (type !== "Feature" || !geometry) {
      problems.push(`Feature ${index} needs a GeoJSON Feature with geometry.`);
      continue;
    }
    if (geometry.type === "Point") continue;
    if (geometry.type !== "LineString") {
      problems.push(
        `Unsupported geometry ${geometry.type} at feature ${index}.`,
      );
      continue;
    }
    const coordinates = geometry.coordinates;
    if (!Array.isArray(coordinates) || !coordinates.every(isPosition)) {
      problems.push(`LineString feature ${index} needs valid coordinates.`);
      continue;
    }
    const stairs = properties?.stairs;
    if (typeof stairs !== "boolean") {
      problems.push(
        `LineString feature ${index} needs a boolean stairs value.`,
      );
      continue;
    }

    let previous: PathNode | undefined;
    for (const position of coordinates) {
      const node = walkwayNode(position);
      if (previous && previous.id !== node.id) {
        const edge = {
          from: previous.id,
          to: node.id,
          lengthMeters: distanceMeters(previous.coordinate, node.coordinate),
          stairs,
        };
        graph.neighbors.get(previous.id)!.push({ nodeId: node.id, edge });
        graph.neighbors.get(node.id)!.push({ nodeId: previous.id, edge });
      }
      previous = node;
    }
  }

  for (const [
    index,
    { type, geometry, properties },
  ] of data.features.entries()) {
    if (type !== "Feature" || geometry?.type !== "Point") continue;
    if (!isPosition(geometry.coordinates)) {
      problems.push(`Point feature ${index} needs valid coordinates.`);
      continue;
    }
    const buildingId = properties?.buildingId;
    const accessible = properties?.accessible;
    const hasBuildingId =
      typeof buildingId === "string" && buildingId.trim() !== "";
    if (!hasBuildingId) {
      problems.push(`Point feature ${index} needs a buildingId.`);
    }
    if (typeof accessible !== "boolean") {
      problems.push(`Point feature ${index} needs a boolean accessible value.`);
      continue;
    }
    if (!hasBuildingId) continue;
    const [longitude, latitude] = geometry.coordinates;
    const node = byPosition.get(`${longitude},${latitude}`);
    if (!node) {
      problems.push(
        `Entrance ${buildingId} (feature ${index}) must share a walkway vertex.`,
      );
      continue;
    }
    node.entrance = { buildingId, accessible };
  }

  return { graph, problems };
}
