import { MapAttribution } from "@/components/MapAttribution";
import { colors } from "@/constants/colors";
import { getBuildingEntrance } from "@/data/campusGraph";
import type { CampusBuilding } from "@/types/campus";
import { StyleSheet, Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";

export function BuildingMapHeader({ building }: { building: CampusBuilding }) {
  const coordinate = getBuildingEntrance(building.id);
  if (!coordinate) {
    return (
      <Text style={styles.unmapped}>
        Entrance location unavailable for {building.name}.
      </Text>
    );
  }

  return (
    <View style={styles.header}>
      <View
        pointerEvents="none"
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Map of the ${building.name} entrance`}
        style={StyleSheet.absoluteFill}
      >
        <MapView
          testID="building-entrance-map"
          style={StyleSheet.absoluteFill}
          region={{
            ...coordinate,
            latitudeDelta: 0.0017,
            longitudeDelta: 0.0022,
          }}
          scrollEnabled={false}
          zoomEnabled={false}
          pitchEnabled={false}
          rotateEnabled={false}
          showsCompass={false}
          showsMyLocationButton={false}
          zoomControlEnabled={false}
          toolbarEnabled={false}
        >
          <Marker
            coordinate={coordinate}
            title={`${building.name} entrance`}
            pinColor={colors.brand}
            testID="building-entrance-pin"
          />
        </MapView>
      </View>
      <MapAttribution />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { height: 150, backgroundColor: colors.tint },
  unmapped: {
    padding: 16,
    color: colors.secondaryText,
    backgroundColor: colors.surface,
  },
});
