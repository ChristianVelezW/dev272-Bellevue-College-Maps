import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DirectionsButton } from "../../components/DirectionsButton";
import { Filter } from "../../components/Filter";
import { PrimaryButton } from "../../components/PrimaryButton";
import { colors } from "../../constants/colors";
import { campusKeys, useBuildingsQuery } from "../../hooks/useCampusQueries";
import { useQueryClient } from "@tanstack/react-query";

export { ErrorFallback as ErrorBoundary } from "@/components/ErrorBoundary";

type MapFilter = "Library" | "Food" | "Restrooms" | "Parking";

const MAP_FILTER_OPTIONS: MapFilter[] = [
  "Library",
  "Food",
  "Restrooms",
  "Parking",
];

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
  const [activeFilter, setActiveFilter] = useState<MapFilter>("Library");
  const [selectedBuildingId, setSelectedBuildingId] = useState("D");

  const {
    data: buildings = [],
    isLoading,
    isError,
    refetch,
  } = useBuildingsQuery();

  const building =
    buildings.find((item) => item.id === selectedBuildingId) ?? buildings[0];

  return (
    <View style={styles.container}>
      <View style={[StyleSheet.absoluteFill, styles.mapLayer]}>
        <Text style={styles.placeholder}>Campus map coming soon</Text>
      </View>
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
              onPress={() => setActiveFilter(option)}
            />
          ))}
        </ScrollView>
      </View>
      {isLoading ? (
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
          {buildings.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {buildings.map((item) => (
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
  mapLayer: {
    backgroundColor: colors.tint,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  placeholder: {
    fontSize: 14,
    color: colors.secondaryText,
  },
  topOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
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
    position: "absolute",
    bottom: 12,
    left: 12,
    right: 12,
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
