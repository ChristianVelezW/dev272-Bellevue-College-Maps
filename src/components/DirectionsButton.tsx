import { colors } from "@/constants/colors";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

type DirectionsButtonProps = {
  buildingId: string;
  roomId?: string;
  name: string;
  onPress?: () => void;
};

export function DirectionsButton({
  buildingId,
  roomId,
  name,
  onPress,
}: DirectionsButtonProps) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Directions to ${name}`}
      style={styles.button}
      onPress={() => {
        onPress?.();
        router.push({
          pathname: "/navigate/[roomId]",
          params: roomId
            ? { roomId }
            : { roomId: buildingId, target: "building" },
        });
      }}
    >
      <Ionicons name="navigate-outline" size={17} color={colors.brand} />
      <Text style={styles.label}>Directions</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 6,
  },
  label: { fontWeight: "600", color: colors.brand },
});
