import { colors } from "@/constants/colors";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { StyleSheet, Text, View } from "react-native";

type FloorDiagramProps = {
  floors: number[];
  selectedFloor: number | undefined;
  roomNumber?: string;
  hasElevator: boolean;
  avoidStairs: boolean;
};

export function FloorDiagram({
  floors,
  selectedFloor,
  roomNumber,
  hasElevator,
  avoidStairs,
}: FloorDiagramProps) {
  if (!floors.length) return null;

  return (
    <View testID="floor-diagram" style={styles.diagram}>
      <Text accessibilityRole="header" style={styles.heading}>
        Floor diagram
      </Text>
      <View style={styles.stack}>
        {[...floors]
          .sort((a, b) => b - a)
          .map((floor) => {
            const selected = floor === selectedFloor;
            return (
              <View
                key={floor}
                accessible
                accessibilityState={{ selected }}
                accessibilityLabel={`Floor ${floor}${selected && roomNumber ? `, room ${roomNumber}` : ""}`}
                style={[styles.level, selected && styles.selectedLevel]}
              >
                <Text
                  style={[styles.floorNumber, selected && styles.selectedText]}
                >
                  Floor {floor}
                </Text>
                {selected && roomNumber && (
                  <Text style={styles.room}>Room {roomNumber}</Text>
                )}
              </View>
            );
          })}
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <MaterialCommunityIcons
            name="elevator"
            size={20}
            color={colors.brand}
            accessible={false}
          />
          <Text style={styles.legendText}>
            {hasElevator ? "Elevator" : "Elevator unconfirmed"}
          </Text>
        </View>
        {!avoidStairs && (
          <View style={styles.legendItem}>
            <MaterialCommunityIcons
              name="stairs"
              size={20}
              color={colors.brand}
              accessible={false}
            />
            <Text style={styles.legendText}>Stairs allowed</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  diagram: { gap: 8 },
  heading: { fontSize: 17, fontWeight: "600", color: colors.text },
  stack: { gap: 3 },
  level: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    columnGap: 12,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 5,
    backgroundColor: colors.surface,
  },
  selectedLevel: { backgroundColor: colors.brand },
  floorNumber: { color: colors.secondaryText, fontSize: 14, fontWeight: "500" },
  selectedText: { color: colors.white, fontWeight: "700" },
  room: { color: colors.white, fontSize: 14, fontWeight: "600" },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  legendText: { fontSize: 13, color: colors.secondaryText },
});
