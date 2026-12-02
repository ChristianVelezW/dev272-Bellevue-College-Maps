import { createContext, ReactNode, useContext, useState } from "react";

type CampusContextValue = {
  accessibleOnly: boolean;
  avoidStairs: boolean;
  setAccessibleOnly: (value: boolean) => void;
  setAvoidStairs: (value: boolean) => void;
};

const CampusContext = createContext<CampusContextValue>({
  accessibleOnly: false,
  avoidStairs: false,
  setAccessibleOnly: () => {},
  setAvoidStairs: () => {},
});

export function CampusProvider({ children }: { children: ReactNode }) {
  const [accessibleOnly, setAccessibleOnly] = useState(false);
  const [avoidStairs, setAvoidStairs] = useState(false);

  return (
    <CampusContext.Provider
      value={{
        accessibleOnly,
        avoidStairs,
        setAccessibleOnly,
        setAvoidStairs,
      }}
    >
      {children}
    </CampusContext.Provider>
  );
}

export function useCampus() {
  return useContext(CampusContext);
}
