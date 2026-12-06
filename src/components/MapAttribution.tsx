import { colors } from "@/constants/colors";
import { Linking, StyleSheet, Text } from "react-native";

export function MapAttribution() {
  return (
    <Text
      accessibilityRole="link"
      style={styles.attribution}
      onPress={() => Linking.openURL("https://www.openstreetmap.org/copyright")}
    >
      © OpenStreetMap contributors
    </Text>
  );
}

const styles = StyleSheet.create({
  attribution: {
    position: "absolute",
    bottom: 22,
    left: 8,
    paddingHorizontal: 4,
    backgroundColor: colors.white,
    color: colors.secondaryText,
    fontSize: 11,
  },
});
