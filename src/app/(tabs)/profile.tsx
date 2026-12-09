import { DirectionsButton } from "@/components/DirectionsButton";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { PrimaryButton } from "@/components/PrimaryButton";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../../constants/colors";
import { useCampus } from "../../context/CampusContext";
import {
  campusKeys,
  useBuildingsQuery,
  useSavedPlacesQuery,
} from "../../hooks/useCampusQueries";

export { ErrorFallback as ErrorBoundary } from "@/components/ErrorBoundary";

export default function ProfileScreen() {
  const queryClient = useQueryClient();

  return (
    <ErrorBoundary
      onReset={() => {
        void queryClient.resetQueries({ queryKey: campusKeys.buildings });
        void queryClient.resetQueries({ queryKey: campusKeys.savedPlaces });
      }}
    >
      <ProfileScreenContent />
    </ErrorBoundary>
  );
}
function ProfileScreenContent() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { accessibleOnly, setAccessibleOnly, avoidStairs, setAvoidStairs } =
    useCampus();

  const {
    data: buildingsData,
    isLoading: isBuildingsLoading,
    isError: isBuildingsError,
    refetch: refetchBuildings,
    isRefetching: isBuildingsRefetching,
  } = useBuildingsQuery();
  const buildings = buildingsData ?? [];

  const {
    data: savedPlaceRefsData,
    isLoading: isSavedPlacesLoading,
    isError: isSavedPlacesError,
    refetch: refetchSavedPlaces,
    isRefetching: isSavedPlacesRefetching,
  } = useSavedPlacesQuery();
  const savedPlaceRefs = savedPlaceRefsData ?? [];

  const isLoading = isBuildingsLoading || isSavedPlacesLoading;
  const isError = isBuildingsError || isSavedPlacesError;
  const showError =
    isError && buildings.length === 0 && savedPlaceRefs.length === 0;
  const isRefreshing =
    (isBuildingsRefetching || isSavedPlacesRefetching) && !isLoading;

  const savedPlaces = savedPlaceRefs.flatMap((place) => {
    const building = buildings.find((item) => item.id === place.building_id);
    if (!building) {
      return [];
    }

    const room = building.rooms.find((item) => item.id === place.room_id);

    return [
      {
        id: place.id,
        buildingId: building.id,
        buildingCode: building.code,
        roomId: room?.id,
        locationName: place.label?.trim() || room?.name || building.name,
        roomNumber: room?.number ?? "Building",
        floor: room?.floor ?? 1,
      },
    ];
  });

  return (
    <ScrollView
      testID="profile-scroll"
      contentContainerStyle={[
        styles.container,
        { paddingTop: insets.top + 20 },
      ]}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => {
            void Promise.all([refetchBuildings(), refetchSavedPlaces()]);
          }}
          tintColor={colors.brand}
          colors={[colors.brand]}
        />
      }
    >
      <Text style={styles.header}>Profile</Text>
      {/* Saved Places */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>SAVED PLACES</Text>
        {isLoading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="small" color={colors.brand} />
            <Text style={styles.stateText}>Loading saved places...</Text>
          </View>
        ) : showError ? (
          <View style={styles.stateBox}>
            <Text style={styles.stateText}>
              Could not load your saved places. Check your connection and try
              again.
            </Text>
            <PrimaryButton
              label="Retry"
              accessibilityLabel="Retry loading saved places"
              iconName="refresh"
              isLoading={isBuildingsRefetching || isSavedPlacesRefetching}
              onPress={() => {
                void refetchBuildings();
                void refetchSavedPlaces();
              }}
            />
          </View>
        ) : (
          <>
            {savedPlaces.length === 0 ? (
              <Text style={styles.emptyText}>
                No saved places yet. Tap Add Place to bookmark a building or
                room.
              </Text>
            ) : null}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.savedPlacesContainer}
            >
              {savedPlaces.map((place) => (
                <View key={place.id} style={styles.placeCard}>
                  <Pressable
                    style={styles.placeDetails}
                    accessibilityRole="button"
                    accessibilityLabel={`Details for ${place.locationName}`}
                    onPress={() =>
                      router.push({
                        pathname: "/building/[id]",
                        params: {
                          id: place.buildingId,
                          floor: String(place.floor),
                          roomId: place.roomId,
                        },
                      })
                    }
                  >
                    <View style={styles.buildingLetterContainer}>
                      <Text style={styles.buildingLetter}>
                        {place.buildingCode}
                      </Text>
                    </View>
                    <Text style={styles.placeName}>{place.locationName}</Text>
                    <Text style={styles.roomNumber}>{place.roomNumber}</Text>
                  </Pressable>
                  <DirectionsButton
                    buildingId={place.buildingId}
                    roomId={place.roomId}
                    name={place.locationName}
                  />
                </View>
              ))}
              {/* Add a Place */}
              <Pressable
                style={styles.addPlaceCard}
                onPress={() => router.push("/place/new")}
              >
                <View style={styles.addIconContainer}>
                  <Ionicons name="add" size={28} color={colors.brand} />
                </View>
                <Text style={styles.addPlaceText}>Add Place</Text>
              </Pressable>
            </ScrollView>
          </>
        )}
      </View>
      {/* Navigation Settings */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>NAVIGATION</Text>
        <View style={styles.settingRow}>
          <View style={styles.settingText}>
            <Text style={styles.settingTitle}>Accessible Routes Only</Text>
          </View>
          <Switch
            accessibilityLabel="Accessible Routes Only"
            value={accessibleOnly}
            onValueChange={setAccessibleOnly}
            trackColor={{ false: colors.neutral, true: colors.brand }}
          />
        </View>
        <View style={styles.settingRow}>
          <View style={styles.settingText}>
            <Text style={styles.settingTitle}>Avoid Stairs</Text>
          </View>
          <Switch
            accessibilityLabel="Avoid Stairs"
            value={avoidStairs}
            onValueChange={setAvoidStairs}
            trackColor={{ false: colors.neutral, true: colors.brand }}
          />
        </View>
      </View>
      {/* App Settings */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>APP</Text>
        <Pressable
          style={styles.reportRow}
          onPress={() => router.push("/report")}
        >
          <Text style={styles.reportText}>Report an Issue</Text>
          <Ionicons name="chevron-forward" size={22} color={colors.handle} />
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    gap: 28,
    backgroundColor: colors.white,
  },
  header: {
    fontSize: 28,
    fontWeight: "600",
    color: colors.text,
  },
  section: {
    gap: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.brand,
  },
  stateBox: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: "center",
    gap: 10,
  },
  stateText: {
    fontSize: 14,
    color: colors.secondaryText,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.secondaryText,
  },
  savedPlacesContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 4,
  },
  placeCard: {
    width: 110,
    minHeight: 130,
    borderWidth: 2,
    borderColor: colors.tintBorder,
    borderRadius: 12,
    padding: 6,
    backgroundColor: colors.white,
  },
  placeDetails: {
    padding: 6,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  buildingLetterContainer: {
    width: 58,
    height: 58,
    backgroundColor: colors.tint,
    borderWidth: 2,
    borderColor: colors.tint,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  buildingLetter: {
    fontSize: 30,
    fontWeight: "600",
    color: colors.brand,
  },
  placeName: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 15,
    color: colors.text,
  },
  roomNumber: {
    fontSize: 12,
    color: colors.secondaryText,
  },
  addPlaceCard: {
    width: 100,
    minHeight: 130,
    borderWidth: 1,
    borderColor: colors.brand,
    borderStyle: "dashed",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.white,
  },
  addIconContainer: {
    width: 48,
    height: 48,
    borderWidth: 1.5,
    borderColor: colors.brand,
    borderStyle: "dashed",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  addPlaceText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.brand,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  settingText: {
    flex: 1,
    paddingRight: 12,
  },
  settingTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
  },
  reportRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  reportText: {
    fontSize: 15,
    fontWeight: "500",
    color: colors.text,
  },
});
