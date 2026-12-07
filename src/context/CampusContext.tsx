import { createContext, ReactNode, useContext, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert } from "react-native";

type CampusPreferences = {
  accessibleOnly: boolean;
  avoidStairs: boolean;
};

const defaults: CampusPreferences = {
  accessibleOnly: false,
  avoidStairs: false,
};
const keys = {
  accessibleOnly: "bc-maps:accessible-only",
  avoidStairs: "bc-maps:avoid-stairs",
};

export async function readCampusPreferences(): Promise<CampusPreferences> {
  try {
    const values = new Map(await AsyncStorage.multiGet(Object.values(keys)));
    return {
      accessibleOnly: values.get(keys.accessibleOnly) === "true",
      avoidStairs: values.get(keys.avoidStairs) === "true",
    };
  } catch {
    return defaults;
  }
}

type CampusContextValue = CampusPreferences & {
  setAccessibleOnly: (value: boolean) => void;
  setAvoidStairs: (value: boolean) => void;
};

const CampusContext = createContext<CampusContextValue>({
  accessibleOnly: false,
  avoidStairs: false,
  setAccessibleOnly: () => {},
  setAvoidStairs: () => {},
});

export function CampusProvider({
  children,
  initialPreferences = defaults,
}: {
  children: ReactNode;
  initialPreferences?: CampusPreferences;
}) {
  const [preferences, setPreferences] = useState(initialPreferences);

  function updatePreference(key: keyof CampusPreferences, value: boolean) {
    setPreferences((previous) => ({ ...previous, [key]: value }));
    void AsyncStorage.setItem(keys[key], String(value)).catch(() => {
      Alert.alert(
        "Couldn’t save setting",
        "Your choice applies this session. Check this setting the next time you open BC Maps.",
      );
    });
  }

  return (
    <CampusContext.Provider
      value={{
        ...preferences,
        setAccessibleOnly: (value) => updatePreference("accessibleOnly", value),
        setAvoidStairs: (value) => updatePreference("avoidStairs", value),
      }}
    >
      {children}
    </CampusContext.Provider>
  );
}

export function useCampus() {
  return useContext(CampusContext);
}
