import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Speech from "expo-speech";
import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import {
  createCampusQueryClient,
  restoreCampusCatalog,
} from "@/lib/campusQueryClient";
import { campusKeys } from "@/hooks/useCampusQueries";
import { getBuildings } from "@/api/building";
import { createIssueReport } from "@/api/reports";
import { colors } from "@/constants/colors";
import { campusGraph, campusWalkways } from "@/data/campusGraph";
import { useGuidance } from "@/hooks/useGuidance";
import type { CampusBuilding } from "@/types/campus";
import { buildManeuvers } from "@/utils/maneuvers";
import { getRouteProgress } from "@/utils/progress";
import { shortestRoute } from "@/utils/routing";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import { Alert, Linking, Pressable, Text } from "react-native";
import NavigationScreen from "../app/navigate/[roomId]";
import SavePlace from "../app/place/new";
import ReportIssue from "../app/report";
import { createSavedPlace } from "@/api/savedPlaces";

const mockReplace = jest.fn();
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn().mockResolvedValue(undefined),
  deactivateKeepAwake: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("expo-speech", () => ({
  speak: jest.fn(),
  stop: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: "light" },
}));
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => false);
let mockRoomId: string | string[] = "C-102";
let mockTarget: string | undefined;
let mockAvoidStairs = false;
let mockAccessibleOnly = false;

const mockBuildings: CampusBuilding[] = [
  {
    id: "C",
    code: "C",
    name: "Student Union",
    category: "Dining",
    hours: "Open until 7:00 PM",
    walk_time: "3 min walk",
    floors: [1, 2],
    tags: ["Accessible entry"],
    rooms: [
      {
        id: "room-key",
        building_id: "C",
        number: "C-102",
        name: "Main Dining Commons",
        floor: 1,
        type: "Study",
        is_accessible: true,
      },
    ],
  },
  {
    id: "D",
    code: "D",
    name: "D Building",
    category: "Library",
    hours: "Open until 8:00 PM",
    walk_time: "2 min walk",
    floors: [1, 2],
    tags: ["Accessible entry"],
    rooms: [
      {
        id: "D-204",
        building_id: "D",
        number: "D-204",
        name: "Media Lab",
        floor: 2,
        type: "Computer Lab",
        is_accessible: true,
      },
    ],
  },
];

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual(
    "@react-native-async-storage/async-storage/jest/async-storage-mock",
  ),
);

jest.mock("@/context/CampusContext", () => ({
  useCampus: () => ({
    avoidStairs: mockAvoidStairs,
    accessibleOnly: mockAccessibleOnly,
  }),
}));

jest.mock("@/hooks/useGuidance", () => ({ useGuidance: jest.fn() }));
const mockGuidance = jest.mocked(useGuidance);

const d = [...campusGraph.nodes.values()].find(
  (node) => node.entrance?.buildingId === "D",
)!;

jest.mock("@/api/building", () => ({
  getBuildings: jest.fn(),
}));

jest.mock("@/api/reports", () => ({
  createIssueReport: jest.fn(),
}));

jest.mock("@/api/savedPlaces", () => ({
  createSavedPlace: jest.fn(),
}));

const route = shortestRoute(campusGraph, d.id, "C")!;
const maneuvers = buildManeuvers(route, "Student Union");
const midpoint = {
  latitude: (route.coordinates[0].latitude + route.coordinates[1].latitude) / 2,
  longitude:
    (route.coordinates[0].longitude + route.coordinates[1].longitude) / 2,
};
const progress = getRouteProgress(route, midpoint, maneuvers)!;
const guiding: ReturnType<typeof useGuidance> = {
  status: "guiding",
  permission: "granted",
  route,
  maneuvers,
  progress,
  position: midpoint,
};

type MockDropdownProps = {
  data?: { label: string; value: string }[];
  placeholder?: string;
  disable?: boolean;
  onChange?: (item: { label: string; value: string }) => void;
};

const mockRenderDropdown = ({
  data = [],
  placeholder,
  disable,
  onChange,
}: MockDropdownProps) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={placeholder}
    disabled={disable}
    onPress={() => {
      if (!disable && data.length > 0) {
        onChange?.(data[0]);
      }
    }}
  >
    <Text>{placeholder}</Text>
  </Pressable>
);

jest.mock("react-native-element-dropdown", () => ({
  Dropdown: (props: MockDropdownProps) => mockRenderDropdown(props),
}));

jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  }),
}));

jest.mock("expo-router", () => ({
  useIsFocused: () => true,
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ roomId: mockRoomId, target: mockTarget }),
  useRouter: () => ({
    replace: mockReplace,
    back: mockBack,
    canGoBack: mockCanGoBack,
  }),
  router: {
    back: () => mockBack(),
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockRoomId = "C-102";
  mockTarget = undefined;
  mockAvoidStairs = false;
  mockAccessibleOnly = false;
  mockCanGoBack.mockReturnValue(false);
  mockGuidance.mockReturnValue(guiding);
  jest.mocked(getBuildings).mockResolvedValue(mockBuildings);
  jest.mocked(createIssueReport).mockReset();
  jest.mocked(createSavedPlace).mockReset();
});

async function renderWithQueryClient(component: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
      mutations: {
        retry: false,
        gcTime: 0,
      },
    },
  });

  return await render(
    <QueryClientProvider client={queryClient}>{component}</QueryClientProvider>,
  );
}

describe("Secondary Route & Modal Smoke Tests (#19)", () => {
  test("opens a saved room after a cold start and a failed catalog refresh", async () => {
    await AsyncStorage.clear();
    const online = createCampusQueryClient();
    await online.fetchQuery({
      queryKey: campusKeys.buildings,
      queryFn: getBuildings,
    });
    online.clear();
    const offline = createCampusQueryClient();
    offline.setDefaultOptions({ queries: { retry: false, gcTime: 0 } });
    await restoreCampusCatalog(offline);
    mockRoomId = "room-key";
    jest.mocked(getBuildings).mockRejectedValue(new Error("Offline"));
    await render(
      <QueryClientProvider client={offline}>
        <NavigationScreen />
      </QueryClientProvider>,
    );
    await waitFor(() =>
      expect(offline.getQueryState(campusKeys.buildings)?.status).toBe("error"),
    );
    expect(screen.getByText("DIRECTIONS")).toBeOnTheScreen();
    expect(mockGuidance).toHaveBeenCalledWith(
      campusGraph,
      "C",
      "Student Union",
      false,
    );
  });

  test.each(["{", '[{"id":"C"}]'])(
    "a damaged offline catalog allows a fresh fetch",
    async (value) => {
      jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce(value);
      const fresh = createCampusQueryClient();
      await restoreCampusCatalog(fresh);
      expect(fresh.getQueryData(campusKeys.buildings)).toBeUndefined();
      expect(
        await fresh.fetchQuery({
          queryKey: campusKeys.buildings,
          queryFn: getBuildings,
        }),
      ).toEqual(mockBuildings);
      fresh.clear();
    },
  );

  test("NavigationScreen shows loading state while buildings are loading", async () => {
    jest
      .mocked(getBuildings)
      .mockImplementationOnce(() => new Promise(() => {}));
    await renderWithQueryClient(<NavigationScreen />);

    expect(screen.getByText("Loading room…")).toBeOnTheScreen();
  });

  test("NavigationScreen shows error fallback and retries loading campus rooms", async () => {
    jest
      .mocked(getBuildings)
      .mockRejectedValueOnce(new Error("Failed to load buildings"))
      .mockResolvedValueOnce(mockBuildings);

    await renderWithQueryClient(<NavigationScreen />);

    expect(
      await screen.findByText("Couldn’t load campus rooms"),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("DIRECTIONS")).toBeOnTheScreen();
  });

  test("NavigationScreen renders room directions and returns home on End Route", async () => {
    await renderWithQueryClient(<NavigationScreen />);

    expect(await screen.findByText("DIRECTIONS")).toBeOnTheScreen();
    expect(mockGuidance).toHaveBeenCalledWith(
      campusGraph,
      "C",
      "Student Union",
      false,
    );
    const card = within(screen.getByTestId("turn-card"));
    expect(card.getByText("Turn left")).toBeOnTheScreen();
    expect(card.getByText("49 ft")).toBeOnTheScreen();
    expect(screen.getByText(/1 min · 254 ft · Arrive by \d/)).toBeOnTheScreen();
    expect(screen.getByText("Head toward Student Union")).toBeOnTheScreen();
    expect(screen.getByTestId("guidance-map").props.showsUserLocation).toBe(
      true,
    );
    expect(
      screen
        .getAllByTestId("campus-walkway")
        .map((line) => line.props.coordinates),
    ).toEqual(campusWalkways);
    const walked = screen.getByTestId("walked-route").props;
    const remaining = screen.getByTestId("remaining-route").props;
    expect(walked.strokeColor).toBe(colors.gray);
    expect(walked.coordinates).toEqual([
      route.coordinates[0],
      progress.splitPoint,
    ]);
    expect(remaining).toMatchObject({
      strokeColor: colors.brand,
      strokeWidth: 6,
      coordinates: [progress.splitPoint, ...route.coordinates.slice(1)],
    });
    expect(screen.getByTestId("destination-entrance").props.coordinate).toEqual(
      route.coordinates[route.coordinates.length - 1],
    );
    await fireEvent.press(screen.getByRole("button", { name: "End Route" }));
    expect(mockReplace).toHaveBeenCalledWith("/");
  });

  test("NavigationScreen navigates back on End Route when history exists", async () => {
    mockCanGoBack.mockReturnValue(true);
    await renderWithQueryClient(<NavigationScreen />);

    expect(await screen.findByText("DIRECTIONS")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "End Route" }));

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  test("announces a nearby turn once and stops speech when guidance closes", async () => {
    function nearTurn(distance: number) {
      mockGuidance.mockReturnValue({
        ...guiding,
        progress: { ...progress, metersToNext: distance },
      });
    }
    nearTurn(30);
    const client = new QueryClient();
    const view = () => (
      <QueryClientProvider client={client}>
        <NavigationScreen />
      </QueryClientProvider>
    );
    const mounted = await render(view());
    await screen.findByTestId("turn-card");
    expect(activateKeepAwakeAsync).toHaveBeenCalledTimes(1);
    const [tag] = jest.mocked(activateKeepAwakeAsync).mock.calls[0];
    expect(Speech.speak).not.toHaveBeenCalled();
    nearTurn(12);
    await mounted.rerender(view());
    await waitFor(() => expect(Speech.speak).toHaveBeenCalledWith("Turn left"));
    nearTurn(7);
    await mounted.rerender(view());
    expect(Speech.speak).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    jest.mocked(Speech.stop).mockClear();
    await mounted.unmount();
    expect(Speech.stop).toHaveBeenCalled();
    expect(deactivateKeepAwake).toHaveBeenCalledWith(tag);
    client.clear();
  });

  test("room IDs and the step-free preference reach guidance", async () => {
    mockRoomId = ["room-key"];
    mockAvoidStairs = true;
    await renderWithQueryClient(<NavigationScreen />);
    expect(await screen.findByText("No stairs")).toBeOnTheScreen();
    expect(mockGuidance).toHaveBeenCalledWith(
      campusGraph,
      "C",
      "Student Union",
      true,
    );
  });

  test("Accessible Routes Only uses the step-free graph even with Avoid Stairs off", async () => {
    mockAccessibleOnly = true;
    await renderWithQueryClient(<NavigationScreen />);
    expect(await screen.findByText("No stairs")).toBeOnTheScreen();
    expect(mockGuidance).toHaveBeenCalledWith(
      campusGraph,
      "C",
      "Student Union",
      true,
    );
  });

  test("building-only directions end at the entrance without room or floor instructions", async () => {
    mockRoomId = "C";
    mockTarget = "building";
    jest
      .mocked(getBuildings)
      .mockResolvedValue([{ ...mockBuildings[0], rooms: [] }]);
    mockGuidance.mockReturnValue({ ...guiding, status: "arrived" });
    await renderWithQueryClient(<NavigationScreen />);
    expect(
      await screen.findByText("You’ve arrived at Student Union."),
    ).toBeOnTheScreen();
    expect(screen.getByText("Student Union entrance")).toBeOnTheScreen();
    expect(screen.queryByText("INDOOR DIRECTIONS")).toBeNull();
    expect(mockGuidance).toHaveBeenCalledWith(
      campusGraph,
      "C",
      "Student Union",
      false,
    );
  });

  test("a missing room shows the fallback before location is requested", async () => {
    mockRoomId = "unknown";
    await renderWithQueryClient(<NavigationScreen />);
    expect(await screen.findByText("Room not found")).toBeOnTheScreen();
    expect(mockGuidance).not.toHaveBeenCalled();
    await fireEvent.press(
      screen.getByRole("button", { name: "Back to Search" }),
    );
    expect(mockReplace).toHaveBeenCalledWith("/search");
  });

  test("before the first fix the map shows the walkways and destination entrance", async () => {
    mockGuidance.mockReturnValue({
      status: "locating",
      permission: "granted",
      position: null,
      route: null,
      maneuvers: [],
      progress: null,
    });
    await renderWithQueryClient(<NavigationScreen />);
    await waitFor(() => {
      expect(screen.getAllByTestId("campus-walkway")).toHaveLength(
        campusWalkways.length,
      );
    });
    expect(screen.getByTestId("destination-entrance").props.coordinate).toEqual(
      route.coordinates[route.coordinates.length - 1],
    );
    expect(screen.queryByTestId("walked-route")).toBeNull();
    expect(screen.queryByTestId("remaining-route")).toBeNull();
    expect(screen.queryByText(/min ·/)).toBeNull();
  });

  test.each([
    ["asking", /allow location access/i],
    ["locating", /finding your location/i],
    ["denied", /location off/i],
    ["location-unavailable", /location unavailable/i],
    ["off-campus", /outside the campus paths/i],
    ["no-route", /no step-free route/i],
    ["rerouting", /rerouting/i],
    ["arrived", /arrived at Student Union/i],
  ] as const)("the turn card explains %s", async (status, message) => {
    mockAvoidStairs = true;
    mockGuidance.mockReturnValue({
      ...guiding,
      status,
      permission: status === "denied" ? "denied" : "granted",
    });
    await renderWithQueryClient(<NavigationScreen />);
    await waitFor(() => {
      expect(
        within(screen.getByTestId("turn-card")).getByText(message),
      ).toBeOnTheScreen();
    });
    if (status === "denied")
      expect(screen.getByTestId("guidance-map").props.showsUserLocation).toBe(
        false,
      );
  });

  test("a disconnected destination explains that no walking route exists with stairs allowed", async () => {
    mockGuidance.mockReturnValue({
      ...guiding,
      route: null,
      maneuvers: [],
      progress: null,
      status: "no-route",
    });
    await renderWithQueryClient(<NavigationScreen />);
    expect(
      await screen.findByText("No walking route to this building."),
    ).toBeOnTheScreen();
  });

  test("manual directions draw the full route and step forward and back without GPS", async () => {
    mockGuidance.mockReturnValue({
      ...guiding,
      status: "denied",
      permission: "denied",
      progress: null,
      position: null,
    });
    const settings = jest.spyOn(Linking, "openSettings").mockResolvedValue();
    await renderWithQueryClient(<NavigationScreen />);
    const card = within(await screen.findByTestId("turn-card"));
    const back = () => screen.getByRole("button", { name: "Back" });
    const next = () => screen.getByRole("button", { name: "Next" });
    expect(card.getByText(/from the D entrance/i)).toBeOnTheScreen();
    expect(back()).toBeDisabled();
    expect(screen.getByTestId("remaining-route").props.coordinates).toEqual(
      route.coordinates,
    );
    expect(screen.queryByTestId("walked-route")).toBeNull();
    for (const step of maneuvers.slice(1)) {
      await fireEvent.press(next());
      expect(card.getByText(step.text)).toBeOnTheScreen();
    }
    expect(next()).toBeDisabled();
    expect(
      screen.getByText("Find room C-102 on this floor."),
    ).toBeOnTheScreen();
    await fireEvent.press(back());
    expect(
      card.getByText(maneuvers[maneuvers.length - 2].text),
    ).toBeOnTheScreen();
    expect(screen.queryByText("INDOOR DIRECTIONS")).toBeNull();
    await fireEvent.press(card.getByRole("button", { name: "Open Settings" }));
    expect(settings).toHaveBeenCalledTimes(1);
    settings.mockRestore();
  });

  test("a denied user can open Settings even when no manual route exists", async () => {
    mockAvoidStairs = true;
    mockGuidance.mockReturnValue({
      status: "denied",
      permission: "denied",
      route: null,
      maneuvers: [],
      progress: null,
      position: null,
    });
    await renderWithQueryClient(<NavigationScreen />);
    expect(
      await screen.findByText(/no step-free route from the D entrance/i),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Open Settings" }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
  });

  test("with location denied, D-204 opens indoors without outdoor steps", async () => {
    mockRoomId = "D-204";
    mockGuidance.mockReturnValue({
      status: "manual-indoors",
      permission: "denied",
      route: shortestRoute(campusGraph, d.id, "D"),
      maneuvers: [],
      position: null,
      progress: null,
    });
    await renderWithQueryClient(<NavigationScreen />);
    expect(
      await screen.findByText("Start at the D entrance."),
    ).toBeOnTheScreen();
    expect(screen.getByText("INDOOR DIRECTIONS")).toBeOnTheScreen();
    expect(screen.getByText("Take the elevator to floor 2.")).toBeOnTheScreen();
    expect(screen.getByText("Find room D-204.")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Open Settings" }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    expect(screen.queryByTestId("remaining-route")).toBeNull();
  });

  test("arriving at the entrance displays the room's indoor directions", async () => {
    mockGuidance.mockReturnValue({ ...guiding, status: "arrived" });
    await renderWithQueryClient(<NavigationScreen />);
    expect(await screen.findByText("INDOOR DIRECTIONS")).toBeOnTheScreen();
    expect(screen.getByText("Enter Student Union.")).toBeOnTheScreen();
    expect(
      screen.getByText("Find room C-102 on this floor."),
    ).toBeOnTheScreen();
  });

  test("keeps the overview through early fixes, follows after 5 m, and pauses on drag", async () => {
    const { mockCamera } = jest.requireMock("react-native-maps");
    const start = route.coordinates[0];
    const nearStart = {
      latitude: start.latitude + (midpoint.latitude - start.latitude) / 5,
      longitude: start.longitude + (midpoint.longitude - start.longitude) / 5,
    };
    function fix(position: typeof start) {
      mockGuidance.mockReturnValue({
        ...guiding,
        position,
        progress: getRouteProgress(route, position, maneuvers),
      });
    }
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          gcTime: 0,
        },
        mutations: {
          retry: false,
          gcTime: 0,
        },
      },
    });
    const renderTree = () => (
      <QueryClientProvider client={queryClient}>
        <NavigationScreen />
      </QueryClientProvider>
    );

    fix(start);
    const { rerender } = await render(renderTree());
    const map = await screen.findByTestId("guidance-map");
    await fireEvent(map, "mapReady");
    await fireEvent(screen.getByTestId("turn-card"), "layout", {
      nativeEvent: { layout: { height: 80 } },
    });
    expect(mockCamera.fitToCoordinates).toHaveBeenCalledWith(
      route.coordinates,
      {
        edgePadding: { top: 112, left: 36, bottom: 32, right: 36 },
        animated: true,
      },
    );
    expect(mockCamera.animateCamera).not.toHaveBeenCalled();
    fix(nearStart);
    await rerender(renderTree());
    expect(mockCamera.animateCamera).not.toHaveBeenCalled();
    fix(midpoint);
    await rerender(renderTree());
    expect(mockCamera.animateCamera).toHaveBeenCalledWith(
      { center: midpoint },
      expect.anything(),
    );
    await fireEvent(map, "panDrag");
    fix(route.coordinates[2]);
    await rerender(renderTree());
    expect(mockCamera.animateCamera).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole("button", { name: "Recenter" }));
    expect(mockCamera.animateCamera).toHaveBeenLastCalledWith(
      { center: route.coordinates[2] },
      expect.anything(),
    );
    expect(screen.queryByRole("button", { name: "Recenter" })).toBeNull();
    expect(mockCamera.fitToCoordinates).toHaveBeenCalledTimes(1);
  });

  test("Recenter follows the user immediately even at the start of a route", async () => {
    const { mockCamera } = jest.requireMock("react-native-maps");
    const start = route.coordinates[0];
    mockGuidance.mockReturnValue({
      ...guiding,
      position: start,
      progress: getRouteProgress(route, start, maneuvers),
    });
    await renderWithQueryClient(<NavigationScreen />);
    const map = await screen.findByTestId("guidance-map");
    await fireEvent(map, "mapReady");
    await fireEvent(screen.getByTestId("turn-card"), "layout", {
      nativeEvent: { layout: { height: 80 } },
    });
    await fireEvent(map, "panDrag");
    await fireEvent.press(screen.getByRole("button", { name: "Recenter" }));
    expect(mockCamera.animateCamera).toHaveBeenCalledWith(
      { center: start },
      expect.anything(),
    );
  });

  test("SavePlace blocks submission and displays inline validation errors for invalid inputs", async () => {
    await renderWithQueryClient(<SavePlace />);

    await screen.findByLabelText("Select a Building");
    const saveButton = await screen.findByRole("button", {
      name: "Save Place",
    });
    await fireEvent.press(saveButton);

    expect(screen.getByText("Please select a building")).toBeOnTheScreen();
    expect(screen.getByText("Please enter a location name")).toBeOnTheScreen();
    expect(screen.getByText("Please select a location type")).toBeOnTheScreen();
    expect(createSavedPlace).not.toHaveBeenCalled();

    await fireEvent.changeText(
      screen.getByPlaceholderText("Ex: Quiet Study Area"),
      "A".repeat(61),
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText("Add additional information..."),
      "B".repeat(251),
    );
    await fireEvent.press(saveButton);

    expect(
      screen.getByText("Location name cannot exceed 60 characters"),
    ).toBeOnTheScreen();
    expect(
      screen.getByText("Notes cannot exceed 250 characters"),
    ).toBeOnTheScreen();
    expect(createSavedPlace).not.toHaveBeenCalled();
  });

  test("SavePlace submits valid place data, shows confirmation alert, and navigates back", async () => {
    jest.mocked(createSavedPlace).mockResolvedValueOnce({
      id: "sp-99",
      building_id: "C",
      room_id: "room-key",
      label: "Quiet Corner",
      location_type: "Study Spot",
      notes: "Near outlets",
      created_at: "2026-12-06T12:00:00.000Z",
    });
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});

    await renderWithQueryClient(<SavePlace />);

    await fireEvent.press(await screen.findByLabelText("Select a Building"));
    await fireEvent.press(screen.getByLabelText("Select a Room"));
    await fireEvent.changeText(
      screen.getByPlaceholderText("Ex: Quiet Study Area"),
      "  Quiet Corner  ",
    );
    await fireEvent.press(screen.getByRole("button", { name: "Study Spot" }));
    await fireEvent.changeText(
      screen.getByPlaceholderText("Add additional information..."),
      "  Near outlets  ",
    );

    await fireEvent.press(screen.getByRole("button", { name: "Save Place" }));

    await waitFor(() => {
      expect(createSavedPlace).toHaveBeenCalledWith(
        {
          building_id: "C",
          room_id: "room-key",
          label: "Quiet Corner",
          location_type: "Study Spot",
          notes: "Near outlets",
        },
        expect.anything(),
      );
    });
    expect(alertSpy).toHaveBeenCalledWith(
      "Place Saved!",
      "Your location has been saved successfully!",
      expect.any(Array),
    );

    const buttons = alertSpy.mock.calls[0][2];
    buttons?.[0]?.onPress?.();
    expect(mockBack).toHaveBeenCalledTimes(1);
    alertSpy.mockRestore();
  });

  test("SavePlace surfaces an error message and alert when submission fails", async () => {
    jest
      .mocked(createSavedPlace)
      .mockRejectedValueOnce(new Error("Failed to save place"));
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});

    await renderWithQueryClient(<SavePlace />);

    await fireEvent.press(await screen.findByLabelText("Select a Building"));
    await fireEvent.changeText(
      screen.getByPlaceholderText("Ex: Quiet Study Area"),
      "Library Study Table",
    );
    await fireEvent.press(screen.getByRole("button", { name: "Study Spot" }));

    await fireEvent.press(screen.getByRole("button", { name: "Save Place" }));

    expect(await screen.findByText("Failed to save place")).toBeOnTheScreen();
    expect(alertSpy).toHaveBeenCalledWith(
      "Unable to Save Location",
      "Failed to save place",
    );
    expect(mockBack).not.toHaveBeenCalled();
    alertSpy.mockRestore();
  });

  test("SavePlace disables Save on building fetch failure and recovers on Retry", async () => {
    jest
      .mocked(getBuildings)
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValueOnce(mockBuildings);

    await renderWithQueryClient(<SavePlace />);

    expect(
      await screen.findByText("Unable to load buildings."),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Save Place" })).toBeDisabled();

    await fireEvent.press(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByLabelText("Select a Building")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Save Place" })).toBeEnabled();
  });

  test("ReportIssue modal renders category filters, disabled Submit button, and dismisses on Cancel", async () => {
    jest
      .mocked(getBuildings)
      .mockImplementationOnce(() => new Promise(() => {}));
    await renderWithQueryClient(<ReportIssue />);

    expect(screen.getByText("Report an Issue")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Bug, filter" }),
    ).not.toBeSelected();
    expect(
      screen.getByRole("button", { name: "Submit Report" }),
    ).toBeDisabled();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Cancel" })).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test("ReportIssue blocks submission and shows validation errors for invalid inputs", async () => {
    await renderWithQueryClient(<ReportIssue />);

    const buildingDropdown = await screen.findByLabelText("Select a Building");
    await fireEvent.press(buildingDropdown);

    await fireEvent.changeText(
      screen.getByPlaceholderText("Describe the issue you encountered..."),
      "Too short",
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Submit Report" }),
    );

    expect(screen.getByText("Please select an issue type")).toBeOnTheScreen();
    expect(
      screen.getByText("Description must be at least 20 characters"),
    ).toBeOnTheScreen();
    expect(createIssueReport).not.toHaveBeenCalled();
  });

  test("ReportIssue submits valid reports and displays confirmation alert", async () => {
    jest.mocked(createIssueReport).mockResolvedValueOnce({
      id: "rep-42",
      category: "Bug",
      building_id: "C",
      room_id: null,
      description: "The elevator near the main entrance is out of service.",
      photo_path: null,
      created_at: "2026-11-29T12:00:00.000Z",
    });
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});

    await renderWithQueryClient(<ReportIssue />);

    const buildingDropdown = await screen.findByLabelText("Select a Building");
    await fireEvent.press(screen.getByRole("button", { name: "Bug, filter" }));
    await fireEvent.press(buildingDropdown);
    await fireEvent.changeText(
      screen.getByPlaceholderText("Describe the issue you encountered..."),
      "  The elevator near the main entrance is out of service.  ",
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Submit Report" }),
    );

    await waitFor(() => {
      expect(createIssueReport).toHaveBeenCalledWith(
        {
          category: "Bug",
          building_id: "C",
          room_id: null,
          description: "The elevator near the main entrance is out of service.",
        },
        expect.anything(),
      );
    });
    expect(alertSpy).toHaveBeenCalledWith(
      "Report Submitted",
      "Thank you for helping improve BC Maps!",
      expect.any(Array),
    );
    alertSpy.mockRestore();
  });

  test("ReportIssue surfaces an error message when submission fails", async () => {
    jest
      .mocked(createIssueReport)
      .mockRejectedValueOnce(new Error("Failed to submit issue report"));
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});

    await renderWithQueryClient(<ReportIssue />);

    const buildingDropdown = await screen.findByLabelText("Select a Building");
    await fireEvent.press(screen.getByRole("button", { name: "Bug, filter" }));
    await fireEvent.press(buildingDropdown);
    await fireEvent.changeText(
      screen.getByPlaceholderText("Describe the issue you encountered..."),
      "The room signage on the second floor lists the wrong number.",
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Submit Report" }),
    );

    expect(
      await screen.findByText("Failed to submit issue report"),
    ).toBeOnTheScreen();
    expect(alertSpy).toHaveBeenCalledWith(
      "Unable to Submit Report",
      "Failed to submit issue report",
    );
    alertSpy.mockRestore();
  });
});
