import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DirectionsButton } from "../../components/DirectionsButton";
import { Filter } from "../../components/Filter";
import { LocationRow } from "../../components/LocationRow";
import { PrimaryButton } from "../../components/PrimaryButton";
import { colors } from "../../constants/colors";
import { useCampus } from "../../context/CampusContext";
import { campusKeys, useBuildingsQuery } from "../../hooks/useCampusQueries";
import { CampusBuilding, CampusRoom } from "../../types/campus";

export { ErrorFallback as ErrorBoundary } from "@/components/ErrorBoundary";

type FilterOption = "All" | "Buildings" | "Rooms" | "Accessible";

type MatchingRoom = CampusRoom & {
  buildingId: string;
  buildingCode: string;
  buildingName: string;
};

type SearchListItem =
  | { type: "header"; id: string; title: string }
  | { type: "room"; id: string; room: MatchingRoom }
  | { type: "building"; id: string; building: CampusBuilding }
  | { type: "empty"; id: string; message: string }
  | {
      type: "status";
      id: string;
      status: "loading" | "error" | "empty-campus" | "no-matches";
    };

const FILTER_OPTIONS: FilterOption[] = [
  "All",
  "Buildings",
  "Rooms",
  "Accessible",
];

export default function SearchScreen() {
  const queryClient = useQueryClient();

  return (
    <ErrorBoundary
      onReset={() => {
        void queryClient.resetQueries({ queryKey: campusKeys.buildings });
      }}
    >
      <SearchScreenContent />
    </ErrorBoundary>
  );
}

function SearchScreenContent() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { accessibleOnly } = useCampus();
  const inputRef = useRef<TextInput>(null);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterOption>("All");
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  const {
    data: buildings = [],
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useBuildingsQuery();

  const rememberSearch = useCallback((value: string) => {
    const term = value.trim();
    if (!term) return;
    setRecentSearches((previous) =>
      [
        term,
        ...previous.filter((item) => item.toLowerCase() !== term.toLowerCase()),
      ].slice(0, 5),
    );
  }, []);

  const normalizedQuery = query.trim().toLowerCase();

  const matchingBuildings = useMemo(
    () =>
      buildings.filter((building) => {
        const matchesText =
          normalizedQuery === "" ||
          building.name.toLowerCase().includes(normalizedQuery) ||
          building.code.toLowerCase().includes(normalizedQuery);

        const matchesAccessible =
          activeFilter !== "Accessible" ||
          building.tags.some((tag) => tag.toLowerCase().includes("accessible"));

        return matchesText && matchesAccessible;
      }),
    [buildings, normalizedQuery, activeFilter],
  );

  const matchingRooms: MatchingRoom[] = useMemo(
    () =>
      buildings.flatMap((building) =>
        building.rooms
          .filter((room) => {
            const matchesText =
              normalizedQuery === "" ||
              room.number.toLowerCase().includes(normalizedQuery) ||
              room.name.toLowerCase().includes(normalizedQuery) ||
              building.name.toLowerCase().includes(normalizedQuery);

            const matchesAccessible =
              (!accessibleOnly && activeFilter !== "Accessible") ||
              room.is_accessible;

            return matchesText && matchesAccessible;
          })
          .map((room) => ({
            ...room,
            buildingId: building.id,
            buildingCode: building.code,
            buildingName: building.name,
          })),
      ),
    [buildings, normalizedQuery, activeFilter, accessibleOnly],
  );

  const showRooms =
    activeFilter === "All" ||
    activeFilter === "Rooms" ||
    activeFilter === "Accessible";
  const showBuildings =
    activeFilter === "All" ||
    activeFilter === "Buildings" ||
    activeFilter === "Accessible";

  const listData: SearchListItem[] = useMemo(() => {
    if (isLoading && buildings.length === 0) {
      return [{ type: "status", id: "status-loading", status: "loading" }];
    }

    if (isError && buildings.length === 0) {
      return [{ type: "status", id: "status-error", status: "error" }];
    }

    if (buildings.length === 0) {
      return [
        { type: "status", id: "status-empty-campus", status: "empty-campus" },
      ];
    }

    const noMatches =
      (!showRooms || matchingRooms.length === 0) &&
      (!showBuildings || matchingBuildings.length === 0);

    if (noMatches) {
      return [
        { type: "status", id: "status-no-matches", status: "no-matches" },
      ];
    }

    const items: SearchListItem[] = [];

    if (showRooms) {
      items.push({
        type: "header",
        id: "header-rooms",
        title: `ROOMS · ${matchingRooms.length} ${matchingRooms.length === 1 ? "RESULT" : "RESULTS"}`,
      });

      if (matchingRooms.length === 0) {
        items.push({
          type: "empty",
          id: "empty-rooms",
          message: "No matching rooms.",
        });
      } else {
        matchingRooms.forEach((room) => {
          items.push({
            type: "room",
            id: `room-${room.id}`,
            room,
          });
        });
      }
    }

    if (showBuildings) {
      items.push({
        type: "header",
        id: "header-buildings",
        title: "BUILDINGS",
      });

      if (matchingBuildings.length === 0) {
        items.push({
          type: "empty",
          id: "empty-buildings",
          message: "No matching buildings.",
        });
      } else {
        matchingBuildings.forEach((building) => {
          items.push({
            type: "building",
            id: `building-${building.id}`,
            building,
          });
        });
      }
    }

    return items;
  }, [
    isLoading,
    isError,
    buildings.length,
    showRooms,
    showBuildings,
    matchingRooms,
    matchingBuildings,
  ]);

  const listHeader = useMemo(
    () => (
      <>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.heading}>
            Search
          </Text>
        </View>

        <View style={styles.controls}>
          <View style={styles.searchField}>
            <View
              style={styles.searchIcon}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Image
                source={require("../../../assets/search/search.svg")}
                style={styles.searchIconImage}
              />
            </View>
            <TextInput
              ref={inputRef}
              style={styles.input}
              accessibilityLabel="Search building or room"
              placeholder="Search building or room (e.g. L-201)"
              placeholderTextColor={colors.secondaryText}
              selectionColor={colors.brand}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={() => rememberSearch(query)}
            />
            {query.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={13}
                style={styles.clearButton}
                onPress={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
              >
                <Image
                  source={require("../../../assets/search/close.svg")}
                  style={styles.clearIconImage}
                  accessibilityElementsHidden
                />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.filterRow}>
            {FILTER_OPTIONS.map((option) => (
              <Filter
                key={option}
                label={option}
                isSelected={activeFilter === option}
                onPress={() => setActiveFilter(option)}
              />
            ))}
          </View>
        </View>
      </>
    ),
    [query, activeFilter, rememberSearch],
  );

  const listFooter = useMemo(
    () => (
      <View style={styles.recentSection}>
        <Text style={styles.sectionTitle}>RECENT</Text>
        {recentSearches.length === 0 ? (
          <Text style={styles.emptyText}>
            Your recent searches will appear here.
          </Text>
        ) : (
          <View style={styles.filterRow}>
            {recentSearches.map((term) => (
              <Pressable
                key={term}
                accessibilityRole="button"
                accessibilityLabel={`Search again for ${term}`}
                style={styles.filterChip}
                onPress={() => {
                  setQuery(term);
                  setActiveFilter("All");
                  rememberSearch(term);
                }}
              >
                <Text style={styles.filterText}>{term}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    ),
    [recentSearches, rememberSearch],
  );

  return (
    <View
      style={[
        styles.screen,
        {
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <FlatList
        testID="search-results-list"
        data={listData}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        refreshControl={
          <RefreshControl
            refreshing={isRefetching && !isLoading}
            onRefresh={() => refetch()}
            tintColor={colors.brand}
            colors={[colors.brand]}
          />
        }
        renderItem={({ item }) => {
          switch (item.type) {
            case "status":
              if (item.status === "loading") {
                return (
                  <View style={[styles.stateBox, styles.listRowItem]}>
                    <ActivityIndicator size="large" color={colors.brand} />
                    <Text style={styles.emptyText}>
                      Loading buildings and rooms...
                    </Text>
                  </View>
                );
              }
              if (item.status === "error") {
                return (
                  <View style={[styles.stateBox, styles.listRowItem]}>
                    <Text style={styles.stateTitle}>
                      Unable to load campus data
                    </Text>
                    <Text style={styles.emptyText}>
                      Check your connection and try again.
                    </Text>
                    <PrimaryButton
                      label="Retry"
                      accessibilityLabel="Retry loading buildings and rooms"
                      iconName="refresh"
                      onPress={() => refetch()}
                      style={styles.stateButton}
                    />
                  </View>
                );
              }
              if (item.status === "empty-campus") {
                return (
                  <View style={[styles.stateBox, styles.listRowItem]}>
                    <Text style={styles.stateTitle}>
                      No campus locations available
                    </Text>
                    <Text style={styles.emptyText}>
                      Pull down to refresh and check for updates.
                    </Text>
                  </View>
                );
              }
              return (
                <View style={[styles.stateBox, styles.listRowItem]}>
                  <Text style={styles.stateTitle}>No matching results</Text>
                  <Text style={styles.emptyText}>
                    No buildings or rooms match your current search or filter.
                  </Text>
                  {normalizedQuery.length > 0 || activeFilter !== "All" ? (
                    <PrimaryButton
                      label="Clear Search & Filters"
                      variant="secondary"
                      onPress={() => {
                        setQuery("");
                        setActiveFilter("All");
                      }}
                      style={styles.stateButton}
                    />
                  ) : null}
                </View>
              );
            case "header":
              return (
                <Text style={[styles.sectionTitle, styles.listHeaderItem]}>
                  {item.title}
                </Text>
              );
            case "empty":
              return (
                <Text style={[styles.emptyText, styles.listRowItem]}>
                  {item.message}
                </Text>
              );
            case "room":
              return (
                <View style={[styles.listRowItem, styles.resultRow]}>
                  <View style={styles.resultDetails}>
                    <LocationRow
                      title={item.room.number}
                      subtitle={`${item.room.buildingName} · Floor ${item.room.floor} · ${item.room.name}`}
                      variant="building"
                      badge={item.room.buildingCode}
                      accessibilityLabel={`${item.room.number}, ${item.room.buildingName}, Floor ${item.room.floor}, ${item.room.name}${item.room.is_accessible ? ", Accessible" : ""}`}
                      onPress={() => {
                        rememberSearch(query || item.room.number);
                        router.push({
                          pathname: "/building/[id]",
                          params: {
                            id: item.room.buildingId,
                            roomId: item.room.id,
                            floor: String(item.room.floor),
                          },
                        });
                      }}
                    />
                  </View>
                  <DirectionsButton
                    buildingId={item.room.buildingId}
                    roomId={item.room.id}
                    name={item.room.number}
                    onPress={() => rememberSearch(query || item.room.number)}
                  />
                </View>
              );
            case "building":
              return (
                <View style={[styles.listRowItem, styles.resultRow]}>
                  <View style={styles.resultDetails}>
                    <LocationRow
                      title={item.building.name}
                      subtitle={`${item.building.floors.length} ${item.building.floors.length === 1 ? "floor" : "floors"} · ${item.building.hours}`}
                      variant="building"
                      badge={item.building.code}
                      onPress={() => {
                        rememberSearch(query || item.building.name);
                        router.push({
                          pathname: "/building/[id]",
                          params: { id: item.building.id },
                        });
                      }}
                    />
                  </View>
                  <DirectionsButton
                    buildingId={item.building.id}
                    name={item.building.name}
                    onPress={() => rememberSearch(query || item.building.name)}
                  />
                </View>
              );
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  resultRow: { flexDirection: "row", alignItems: "center" },
  resultDetails: { flex: 1, minWidth: 0 },
  screen: { flex: 1, backgroundColor: colors.white },
  container: { paddingBottom: 24 },
  header: {
    minHeight: 60,
    paddingTop: 8,
    paddingBottom: 12,
    paddingHorizontal: 20,
  },
  controls: {
    paddingTop: 4,
    paddingHorizontal: 20,
    gap: 14,
  },
  heading: {
    fontSize: 30,
    lineHeight: 40,
    fontWeight: "700",
    color: colors.text,
  },
  searchField: {
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1.5,
    borderColor: colors.brand,
    borderRadius: 12,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
  },
  searchIcon: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  searchIconImage: { width: 14.7917, height: 14.7917 },
  clearButton: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  clearIconImage: { width: 10.3125, height: 10.3125 },
  input: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    padding: 0,
    fontSize: 16,
    fontWeight: "500",
    color: colors.text,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  filterChip: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  filterText: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.text,
  },
  listHeaderItem: {
    marginTop: 14,
    marginBottom: 14,
    paddingHorizontal: 20,
  },
  listRowItem: {
    paddingHorizontal: 20,
  },
  recentSection: {
    marginTop: 14,
    paddingHorizontal: 20,
    gap: 14,
  },
  sectionTitle: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    letterSpacing: 0.768,
    color: colors.brand,
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.secondaryText,
  },
  stateBox: {
    marginTop: 16,
    marginHorizontal: 20,
    paddingVertical: 28,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
    textAlign: "center",
  },
  stateButton: {
    marginTop: 4,
  },
});
