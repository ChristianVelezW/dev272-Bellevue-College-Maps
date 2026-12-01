import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Filter } from "../../components/Filter";
import { LocationRow } from "../../components/LocationRow";
import { colors } from "../../constants/colors";
import { useCampus } from "../../context/CampusContext";
import { CampusBuilding, CampusRoom } from "../../types/campus";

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
  | { type: "empty"; id: string; message: string };

const FILTER_OPTIONS: FilterOption[] = [
  "All",
  "Buildings",
  "Rooms",
  "Accessible",
];

export default function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { buildings } = useCampus();
  const inputRef = useRef<TextInput>(null);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterOption>("All");
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  function rememberSearch(value: string) {
    const term = value.trim();
    if (!term) return;
    setRecentSearches((previous) =>
      [
        term,
        ...previous.filter((item) => item.toLowerCase() !== term.toLowerCase()),
      ].slice(0, 5),
    );
  }

  const normalizedQuery = query.trim().toLowerCase();

  const matchingBuildings = buildings.filter((building) => {
    const matchesText =
      normalizedQuery === "" ||
      building.name.toLowerCase().includes(normalizedQuery) ||
      building.code.toLowerCase().includes(normalizedQuery);

    const matchesAccessible =
      activeFilter !== "Accessible" ||
      building.tags.some((tag) => tag.toLowerCase().includes("accessible"));

    return matchesText && matchesAccessible;
  });

  const matchingRooms: MatchingRoom[] = buildings.flatMap((building) =>
    building.rooms
      .filter((room) => {
        const matchesText =
          normalizedQuery === "" ||
          room.number.toLowerCase().includes(normalizedQuery) ||
          room.name.toLowerCase().includes(normalizedQuery) ||
          building.name.toLowerCase().includes(normalizedQuery);

        const matchesAccessible =
          activeFilter !== "Accessible" || room.is_accessible;

        return matchesText && matchesAccessible;
      })
      .map((room) => ({
        ...room,
        buildingId: building.id,
        buildingCode: building.code,
        buildingName: building.name,
      })),
  );

  const showRooms =
    activeFilter === "All" ||
    activeFilter === "Rooms" ||
    activeFilter === "Accessible";
  const showBuildings =
    activeFilter === "All" ||
    activeFilter === "Buildings" ||
    activeFilter === "Accessible";

  const listData: SearchListItem[] = [];

  if (showRooms) {
    listData.push({
      type: "header",
      id: "header-rooms",
      title: `ROOMS · ${matchingRooms.length} ${matchingRooms.length === 1 ? "RESULT" : "RESULTS"}`,
    });

    if (matchingRooms.length === 0) {
      listData.push({
        type: "empty",
        id: "empty-rooms",
        message: "No matching rooms.",
      });
    } else {
      matchingRooms.forEach((room) => {
        listData.push({
          type: "room",
          id: `room-${room.id}`,
          room,
        });
      });
    }
  }

  if (showBuildings) {
    listData.push({
      type: "header",
      id: "header-buildings",
      title: "BUILDINGS",
    });

    if (matchingBuildings.length === 0) {
      listData.push({
        type: "empty",
        id: "empty-buildings",
        message: "No matching buildings.",
      });
    } else {
      matchingBuildings.forEach((building) => {
        listData.push({
          type: "building",
          id: `building-${building.id}`,
          building,
        });
      });
    }
  }

  const listHeader = (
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
  );

  const listFooter = (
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
        data={listData}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        renderItem={({ item }) => {
          switch (item.type) {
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
                <View style={styles.listRowItem}>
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
                        params: { id: item.room.buildingId },
                      });
                    }}
                  />
                </View>
              );

            case "building":
              return (
                <View style={styles.listRowItem}>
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
              );
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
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
    minHeight: 34,
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderRadius: 17,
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
});
