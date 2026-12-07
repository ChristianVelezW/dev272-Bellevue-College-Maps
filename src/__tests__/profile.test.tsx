import { getBuildings } from "@/api/building";
import { getSavedPlaces } from "@/api/savedPlaces";
import type { CampusBuilding, SavedPlace } from "@/types/campus";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import ProfileScreen from "../app/(tabs)/profile";
import {
  CampusProvider,
  readCampusPreferences,
} from "../context/CampusContext";

jest.mock("@/api/building", () => ({
  getBuildings: jest.fn(),
}));

jest.mock("@/api/savedPlaces", () => ({
  getSavedPlaces: jest.fn(),
}));

const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

const mockBuildings: CampusBuilding[] = [
  {
    id: "L",
    code: "L",
    name: "L Building",
    category: "Academic",
    hours: "Open until 10:00 PM",
    walk_time: "4 min walk",
    floors: [1, 2, 3],
    tags: ["Accessible entry", "Elevator", "Restrooms"],
    rooms: [
      {
        id: "L-302",
        building_id: "L",
        number: "L-302",
        name: "Quiet Study Room",
        floor: 3,
        type: "Study",
        is_accessible: true,
      },
    ],
  },
];

const mockSavedPlaces: SavedPlace[] = [
  {
    id: "sp-1",
    building_id: "L",
    room_id: "L-302",
    label: "Quiet Study Room",
    created_at: "2026-11-01T00:00:00.000Z",
    location_type: "Other",
    notes: "",
  },
];

let queryClient: QueryClient;

async function renderProfile(ui: React.ReactElement) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 44, right: 0, bottom: 34, left: 0 },
      }}
    >
      <QueryClientProvider client={queryClient}>
        <CampusProvider>{ui}</CampusProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  (getBuildings as jest.Mock).mockReset();
  (getSavedPlaces as jest.Mock).mockReset();
  (getBuildings as jest.Mock).mockResolvedValue(mockBuildings);
  (getSavedPlaces as jest.Mock).mockResolvedValue(mockSavedPlaces);
  queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });
});

afterEach(async () => {
  await act(async () => {
    await queryClient.cancelQueries();
  });
  queryClient.clear();
  jest.useRealTimers();
});

describe("Profile Screen", () => {
  test("displays the profile page and all section headers", async () => {
    await renderProfile(<ProfileScreen />);

    expect(await screen.findByText("Profile")).toBeOnTheScreen();
    expect(screen.getByText("SAVED PLACES")).toBeOnTheScreen();
    expect(screen.getByText("NAVIGATION")).toBeOnTheScreen();
    expect(screen.getByText("APP")).toBeOnTheScreen();
    await screen.findByText("Quiet Study Room");
  });

  test("displays loading state while saved places or buildings are loading", async () => {
    (getBuildings as jest.Mock).mockImplementationOnce(
      () => new Promise(() => {}),
    );
    (getSavedPlaces as jest.Mock).mockImplementationOnce(
      () => new Promise(() => {}),
    );
    await renderProfile(<ProfileScreen />);

    expect(screen.getByText("Loading saved places...")).toBeOnTheScreen();
  });

  test("displays error state and retries loading saved places", async () => {
    (getBuildings as jest.Mock)
      .mockRejectedValueOnce(new Error("Failed to load buildings"))
      .mockResolvedValueOnce(mockBuildings);
    (getSavedPlaces as jest.Mock)
      .mockRejectedValueOnce(new Error("Failed to load saved places"))
      .mockResolvedValueOnce(mockSavedPlaces);

    await renderProfile(<ProfileScreen />);

    expect(
      await screen.findByText(
        "Could not load your saved places. Check your connection and try again.",
      ),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Quiet Study Room")).toBeOnTheScreen();
  });

  test("displays empty state message when there are no saved places", async () => {
    (getSavedPlaces as jest.Mock).mockResolvedValueOnce([]);
    await renderProfile(<ProfileScreen />);

    expect(await screen.findByText(/No saved places yet\./i)).toBeOnTheScreen();
    expect(screen.getByText("Add Place")).toBeOnTheScreen();
  });

  test("displays building-only saved places using their custom name", async () => {
    (getSavedPlaces as jest.Mock).mockResolvedValue([
      {
        id: "sp-2",
        building_id: "L",
        room_id: null,
        label: "My Favourite Building",
        created_at: "2026-11-24T12:00:00.000Z",
        location_type: "Other",
        notes: null,
      },
    ]);

    await renderProfile(<ProfileScreen />);

    expect(await screen.findByText("My Favourite Building")).toBeOnTheScreen();
    expect(screen.getByText("Building")).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole("button", {
        name: "Directions to My Favourite Building",
      }),
    );
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/navigate/[roomId]",
      params: { roomId: "L", target: "building" },
    });
  });

  test("opens the correct building and floor when a saved place is selected", async () => {
    await renderProfile(<ProfileScreen />);

    await fireEvent.press(await screen.findByText("Quiet Study Room"));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/building/[id]",
      params: {
        id: "L",
        floor: "3",
        roomId: "L-302",
      },
    });
    await fireEvent.press(
      screen.getByRole("button", { name: "Directions to Quiet Study Room" }),
    );
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/navigate/[roomId]",
      params: { roomId: "L-302" },
    });
  });

  test("opens the Add Place screen", async () => {
    await renderProfile(<ProfileScreen />);
    await fireEvent.press(await screen.findByText("Add Place"));
    expect(mockPush).toHaveBeenCalledWith("/place/new");
  });

  test("opens the Report an Issue screen", async () => {
    await renderProfile(<ProfileScreen />);
    await fireEvent.press(await screen.findByText("Report an Issue"));
    expect(mockPush).toHaveBeenCalledWith("/report");
  });

  test("allows users to change navigation settings", async () => {
    await renderProfile(<ProfileScreen />);
    const accessibleSwitch = await screen.findByRole("switch", {
      name: "Accessible Routes Only",
    });

    const stairsSwitch = screen.getByRole("switch", {
      name: "Avoid Stairs",
    });

    expect(accessibleSwitch.props.value).toBe(false);
    expect(stairsSwitch.props.value).toBe(false);

    await fireEvent(accessibleSwitch, "valueChange", true);
    expect(accessibleSwitch.props.value).toBe(true);

    await fireEvent(stairsSwitch, "valueChange", true);
    expect(stairsSwitch.props.value).toBe(true);
    expect(await readCampusPreferences()).toEqual({
      accessibleOnly: true,
      avoidStairs: true,
    });
    await fireEvent(accessibleSwitch, "valueChange", false);
    const saved = await readCampusPreferences();
    expect(saved).toEqual({ accessibleOnly: false, avoidStairs: true });
    await screen.unmount();
    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 44, right: 0, bottom: 34, left: 0 },
        }}
      >
        <QueryClientProvider client={queryClient}>
          <CampusProvider initialPreferences={saved}>
            <ProfileScreen />
          </CampusProvider>
        </QueryClientProvider>
      </SafeAreaProvider>,
    );
    expect(
      screen.getByRole("switch", { name: "Avoid Stairs" }).props.value,
    ).toBe(true);
    expect(
      screen.getByRole("switch", { name: "Accessible Routes Only" }).props
        .value,
    ).toBe(false);
  });

  test("refreshes buildings and saved places on pull-to-refresh", async () => {
    await renderProfile(<ProfileScreen />);
    await screen.findByText("Quiet Study Room");

    (getBuildings as jest.Mock).mockClear();
    (getSavedPlaces as jest.Mock).mockClear();

    const scrollView = screen.getByTestId("profile-scroll");
    await act(async () => {
      await scrollView.props.refreshControl.props.onRefresh();
    });

    await waitFor(() => {
      expect(getBuildings).toHaveBeenCalledTimes(1);
      expect(getSavedPlaces).toHaveBeenCalledTimes(1);
    });
  });

  test("keeps cached saved places visible when only buildings refresh fails", async () => {
    await renderProfile(<ProfileScreen />);
    expect(await screen.findByText("Quiet Study Room")).toBeOnTheScreen();
    (getBuildings as jest.Mock).mockRejectedValueOnce(
      new Error("Network request failed"),
    );

    const scrollView = screen.getByTestId("profile-scroll");
    await act(async () => {
      await scrollView.props.refreshControl.props.onRefresh();
    });
    await waitFor(() => {
      expect(screen.getByText("Quiet Study Room")).toBeOnTheScreen();
      expect(
        screen.queryByText(
          "Could not load your saved places. Check your connection and try again.",
        ),
      ).toBeNull();
    });
  });

  test("keeps cached saved places visible when only saved places refresh fails", async () => {
    await renderProfile(<ProfileScreen />);
    expect(await screen.findByText("Quiet Study Room")).toBeOnTheScreen();
    (getSavedPlaces as jest.Mock).mockRejectedValueOnce(
      new Error("Network request failed"),
    );

    const scrollView = screen.getByTestId("profile-scroll");
    await act(async () => {
      await scrollView.props.refreshControl.props.onRefresh();
    });
    await waitFor(() => {
      expect(screen.getByText("Quiet Study Room")).toBeOnTheScreen();
      expect(
        screen.queryByText(
          "Could not load your saved places. Check your connection and try again.",
        ),
      ).toBeNull();
    });
  });
});
