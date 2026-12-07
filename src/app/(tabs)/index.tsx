import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MapView, { Marker, Polyline } from "react-native-maps";
import { campusWalkways, getBuildingEntrance } from "@/data/campusGraph";
import { MapAttribution } from "@/components/MapAttribution";
import { DirectionsButton } from "../../components/DirectionsButton";
import { Filter } from "../../components/Filter";
import { PrimaryButton } from "../../components/PrimaryButton";
import { colors } from "../../constants/colors";
import { campusKeys, useBuildingsQuery } from "../../hooks/useCampusQueries";
import { useQueryClient } from "@tanstack/react-query";
import type { CampusBuilding } from "@/types/campus";

export { ErrorFallback as ErrorBoundary } from "@/components/ErrorBoundary";

type MapFilter = "Library" | "Food" | "Restrooms" | "Parking";

const MAP_FILTER_OPTIONS: MapFilter[] = [
  "Library",
  "Food",
  "Restrooms",
  "Parking",
];

const parkingGarage = { latitude: 47.585655, longitude: -122.147284 };

function matchesFilter(building: CampusBuilding, filter: MapFilter | null) {
  if (!filter) return true;
  if (filter === "Parking") return false;
  const tags = building.tags.map((tag) => tag.toLowerCase());
  if (filter === "Food")
    return building.category === "Dining" || tags.includes("food");
  if (filter === "Library")
    return building.category === "Library" || tags.includes("library");
  return tags.includes("restrooms") || tags.includes("restroom");
}

export default function MapScreen() {
  const queryClient = useQueryClient();

  return (
    <ErrorBoundary
      onReset={() => {
        void queryClient.resetQueries({ queryKey: campusKeys.buildings });
      }}
    >
      <MapScreenContent />
    </ErrorBoundary>
  );
}
function MapScreenContent() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const [mapReady, setMapReady] = useState(false);
  const [activeFilter, setActiveFilter] = useState<MapFilter | null>(null);
  const [selectedBuildingId, setSelectedBuildingId] = useState("D");

  const {
    data: buildings = [],
    isLoading,
    isError,
    refetch,
  } = useBuildingsQuery();

  const visibleBuildings = useMemo(
    () => buildings.filter((item) => matchesFilter(item, activeFilter)),
    [buildings, activeFilter],
  );
  const building =
    visibleBuildings.find((item) => item.id === selectedBuildingId) ??
    visibleBuildings[0];

  const pins = useMemo(
    () =>
      visibleBuildings.flatMap((item) => {
        const coordinate = getBuildingEntrance(item.id);
        return coordinate ? [{ building: item, coordinate }] : [];
      }),
    [visibleBuildings],
  );

  useEffect(() => {
    if (!mapReady) return;
    const coordinates =
      activeFilter === "Parking"
        ? [parkingGarage]
        : pins.map((pin) => pin.coordinate);
    if (coordinates.length === 1) {
      mapRef.current?.animateCamera({ center: coordinates[0] });
    } else if (coordinates.length > 1) {
      mapRef.current?.fitToCoordinates(coordinates, {
        edgePadding: { top: 32, right: 32, bottom: 38, left: 32 },
        animated: false,
      });
    }
  }, [mapReady, pins, activeFilter]);

  return (
    <View style={styles.container}>
      <View style={[styles.topOverlay, { paddingTop: insets.top + 9 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search building or room"
          accessibilityHint="Opens the Search tab"
          onPress={() => router.navigate("/search")}
          style={({ pressed }) => [styles.searchBar, pressed && styles.pressed]}
        >
          <View
            style={styles.searchIcon}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Image
              source={require("../../../assets/search/search.svg")}
              style={styles.searchIconImage}
              accessible={false}
            />
          </View>
          <Text style={styles.searchText} numberOfLines={1}>
            Search building or room
          </Text>
        </Pressable>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterRow}
        >
          {MAP_FILTER_OPTIONS.map((option) => (
            <Filter
              key={option}
              label={option}
              isSelected={activeFilter === option}
              onPress={() =>
                setActiveFilter((current) =>
                  current === option ? null : option,
                )
              }
            />
          ))}
        </ScrollView>
      </View>

      <View style={styles.mapLayer}>
        <MapView
          ref={mapRef}
          onMapReady={() => setMapReady(true)}
          testID="home-map"
          style={StyleSheet.absoluteFill}
          initialRegion={{
            latitude: 47.58535,
            longitude: -122.1482,
            latitudeDelta: 0.009,
            longitudeDelta: 0.009,
          }}
          moveOnMarkerPress={false}
          toolbarEnabled={false}
        >
          {campusWalkways.map((line, index) => (
            <Polyline
              key={index}
              coordinates={line}
              strokeColor={colors.tintBorder}
              strokeWidth={2}
            />
          ))}
          {activeFilter === "Parking" && (
            <Marker
              testID="parking-garage-pin"
              identifier="parking-garage"
              coordinate={parkingGarage}
              title="Campus Parking Garage"
            />
          )}
          {pins.map(({ building: item, coordinate }) => {
            const selected = item.id === building?.id;
            return (
              <Marker
                key={item.id}
                identifier={item.id}
                testID={`building-pin-${item.id}`}
                coordinate={coordinate}
                title={item.name}
                anchor={{ x: 0.5, y: 0.5 }}
                zIndex={selected ? 1 : 0}
                onPress={() => setSelectedBuildingId(item.id)}
              >
                <View style={[styles.pin, selected && styles.selectedPin]}>
                  <Text
                    style={[styles.pinCode, selected && styles.selectedPinCode]}
                  >
                    {item.code}
                  </Text>
                </View>
              </Marker>
            );
          })}
        </MapView>
        <MapAttribution />
      </View>

      {activeFilter === "Parking" ? (
        <View style={styles.buildingCard}>
          <Text style={styles.buildingName}>Campus Parking Garage</Text>
          <Pressable
            accessibilityRole="link"
            style={styles.detailsButton}
            onPress={() =>
              Linking.openURL(
                "https://www.bellevuecollege.edu/maps-directions/parking-lots/",
              )
            }
          >
            <Text style={styles.detailsText}>Campus parking map</Text>
          </Pressable>
        </View>
      ) : isLoading ? (
        <View style={styles.buildingCard}>
          <View style={styles.cardHandle} />
          <View style={styles.stateRow}>
            <ActivityIndicator size="small" color={colors.brand} />
            <Text style={styles.buildingSubtitle}>
              Loading building info...
            </Text>
          </View>
        </View>
      ) : isError && !buildings.length ? (
        <View style={styles.buildingCard}>
          <View style={styles.cardHandle} />
          <Text style={styles.buildingName}>Could not load building info</Text>
          <Text style={styles.buildingSubtitle}>
            Check your connection and try again.
          </Text>
          <PrimaryButton
            label="Retry"
            accessibilityLabel="Retry loading building info"
            iconName="refresh"
            onPress={() => refetch()}
          />
        </View>
      ) : building ? (
        <View style={styles.buildingCard}>
          <View style={styles.cardHandle} />
          {visibleBuildings.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {visibleBuildings.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${item.name}`}
                  accessibilityState={{ selected: item.id === building.id }}
                  onPress={() => setSelectedBuildingId(item.id)}
                  style={[
                    styles.buildingChoice,
                    item.id === building.id && styles.selectedBuildingChoice,
                  ]}
                >
                  <Text style={styles.choiceText}>{item.code}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          <View style={styles.buildingSummary}>
            <View style={styles.buildingTile}>
              <Text style={styles.buildingCode}>{building.code}</Text>
            </View>
            <View style={styles.buildingText}>
              <Text style={styles.buildingName} numberOfLines={1}>
                {building.name}
              </Text>
              <Text style={styles.buildingSubtitle}>
                {`${building.category} · ${building.floors.length} ${building.floors.length === 1 ? "floor" : "floors"} · ${building.walk_time}`}
              </Text>
            </View>
          </View>
          <DirectionsButton buildingId={building.id} name={building.name} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Details"
            accessibilityHint="Opens the building details"
            onPress={() =>
              router.push({
                pathname: "/building/[id]",
                params: { id: building.id },
              })
            }
            style={({ pressed }) => [
              styles.detailsButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.detailsText}>Details</Text>
          </Pressable>
        </View>
      ) : activeFilter ? (
        <View style={styles.buildingCard}>
          <Text style={styles.buildingName}>No matches for {activeFilter}</Text>
          <PrimaryButton
            label="Clear filter"
            onPress={() => setActiveFilter(null)}
          />
        </View>
      ) : (
        <View style={styles.buildingCard}>
          <View style={styles.cardHandle} />
          <Text style={styles.buildingName}>No buildings available</Text>
          <Text style={styles.buildingSubtitle}>
            No building details are listed right now. Search to browse campus
            locations.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  buildingChoice: {
    minHeight: 44,
    minWidth: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.tintBorder,
  },
  selectedBuildingChoice: {
    backgroundColor: colors.tint,
    borderColor: colors.brand,
  },
  choiceText: { fontWeight: "600", color: colors.brand },
  container: {
    flex: 1,
  },
  pin: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: colors.brand,
    backgroundColor: colors.white,
  },
  selectedPin: { backgroundColor: colors.brand, borderColor: colors.white },
  pinCode: { color: colors.brand, fontSize: 13, fontWeight: "700" },
  selectedPinCode: { color: colors.white },
  mapLayer: { flex: 1, backgroundColor: colors.tint },
  topOverlay: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: colors.white,
  },
  searchBar: {
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.tintBorder,
    borderRadius: 12,
  },
  filterScroll: {
    flexGrow: 0,
    marginTop: 12,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
  },
  pressed: {
    opacity: 0.7,
  },
  searchIcon: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  searchIconImage: {
    width: 15,
    height: 15,
  },
  searchText: {
    flex: 1,
    fontSize: 16,
    color: colors.gray,
  },
  buildingCard: {
    margin: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.tintBorder,
    borderRadius: 16,
    paddingTop: 10,
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 14,
  },
  cardHandle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    backgroundColor: colors.tintBorder,
    borderRadius: 2,
  },
  stateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 12,
  },
  buildingSummary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  buildingTile: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  buildingCode: {
    color: colors.white,
    fontSize: 19,
    fontWeight: "700",
  },
  buildingText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  buildingName: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "600",
  },
  buildingSubtitle: {
    color: colors.secondaryText,
    fontSize: 14,
  },
  detailsButton: {
    height: 48,
    borderRadius: 26,
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  detailsText: {
    color: colors.brand,
    fontSize: 17,
    fontWeight: "600",
  },
});
