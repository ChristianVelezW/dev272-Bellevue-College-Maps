import { getBuildingById, getBuildings } from "@/api/building";
import BuildingDetailScreen from "@/app/building/[id]";
import * as campusPreferences from "@/context/CampusContext";
import { CampusProvider } from "@/context/CampusContext";
import type { CampusBuilding } from "@/types/campus";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";

jest.mock("@/api/building", () => ({
  getBuildings: jest.fn(),
  getBuildingById: jest.fn(),
}));

let mockParams: { id?: string | string[]; roomId?: string; floor?: string } = {
  id: "L",
};
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();

jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: () => false,
  }),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, right: 0, bottom: 34, left: 0 }),
}));

jest.mock("expo-image", () => ({ Image: "Image" }));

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
        id: "L-101",
        building_id: "L",
        number: "L-101",
        name: "Lecture Hall",
        floor: 1,
        type: "Classroom",
        is_accessible: true,
      },
      {
        id: "L-201",
        building_id: "L",
        number: "L-201",
        name: "Classroom",
        floor: 2,
        type: "Classroom",
        is_accessible: true,
      },
      {
        id: "L-205",
        building_id: "L",
        number: "L-205",
        name: "Classroom",
        floor: 2,
        type: "Classroom",
        is_accessible: true,
      },
      {
        id: "L-225",
        building_id: "L",
        number: "L-225",
        name: "Faculty Office",
        floor: 2,
        type: "Office",
        is_accessible: false,
      },
    ],
  },
  {
    id: "D",
    code: "D",
    name: "D Building (Library Media Center)",
    category: "Library",
    hours: "Open until 8:00 PM",
    walk_time: "2 min walk",
    floors: [1, 2],
    tags: ["Accessible entry", "Elevator", "Study Spaces"],
    rooms: [
      {
        id: "D-101",
        building_id: "D",
        number: "D-101",
        name: "Main Library Desk",
        floor: 1,
        type: "Study",
        is_accessible: true,
      },
    ],
  },
  {
    id: "N",
    code: "N",
    name: "N Building",
    category: "Academic",
    hours: "Open until 9:00 PM",
    walk_time: "5 min walk",
    floors: [1, 2],
    tags: ["Accessible entry", "Elevator"],
    rooms: [
      {
        id: "N-201",
        building_id: "N",
        number: "N-201",
        name: "Computer Science Lab",
        floor: 2,
        type: "Computer Lab",
        is_accessible: true,
      },
    ],
  },
];

let queryClient: QueryClient;

async function renderDetail(ui: React.ReactElement) {
  return await render(
    <QueryClientProvider client={queryClient}>
      <CampusProvider>{ui}</CampusProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.useFakeTimers();
  mockParams = { id: "L" };
  jest.clearAllMocks();
  (getBuildings as jest.Mock).mockResolvedValue(mockBuildings);
  (getBuildingById as jest.Mock).mockImplementation(async (id: string) => {
    const key = id.trim().toLowerCase();
    return mockBuildings.find((b) => b.id.toLowerCase() === key) ?? null;
  });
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
    jest.runOnlyPendingTimers();
  });
  queryClient.clear();
  jest.useRealTimers();
});

test("shows loading state while fetching building details", async () => {
  (getBuildingById as jest.Mock).mockImplementationOnce(
    () => new Promise(() => {}),
  );
  await renderDetail(<BuildingDetailScreen />);

  expect(screen.getByText("Loading building details...")).toBeOnTheScreen();
});

test("shows error fallback and retries loading building details", async () => {
  (getBuildingById as jest.Mock)
    .mockRejectedValueOnce(new Error("Network failure"))
    .mockResolvedValueOnce(mockBuildings[0]);

  await renderDetail(<BuildingDetailScreen />);

  expect(await screen.findByText("Could not load building")).toBeOnTheScreen();
  const retryButton = screen.getByRole("button", { name: "Retry" });
  await fireEvent.press(retryButton);

  expect(await screen.findByText("L Building")).toBeOnTheScreen();
});

test("shows the requested building and changes the plan, rooms, and destination with its floor", async () => {
  await renderDetail(<BuildingDetailScreen />);
  expect(await screen.findByText("L Building")).toBeOnTheScreen();
  expect(screen.getByText("L-101 · Lecture Hall")).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole("tab", { name: "Floor 2" }));

  expect(screen.getByRole("tab", { name: "Floor 2" })).toBeSelected();
  expect(
    within(screen.getByTestId("floor-diagram")).getByText("Room L-201"),
  ).toBeOnTheScreen();
  expect(screen.getByText("ROOMS ON FLOOR 2")).toBeOnTheScreen();
  expect(screen.getByText("L-201 · Classroom")).toBeOnTheScreen();
  expect(screen.getByText("L-225 · Faculty Office")).toBeOnTheScreen();
  expect(screen.queryByText("L-101 · Lecture Hall")).toBeNull();

  await fireEvent.press(
    screen.getByRole("button", { name: "Directions to L-201" }),
  );
  expect(mockPush).toHaveBeenCalledWith({
    pathname: "/navigate/[roomId]",
    params: { roomId: "L-201" },
  });

  await fireEvent.press(screen.getByText("L-205 · Classroom"));
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: "/navigate/[roomId]",
    params: { roomId: "L-205" },
  });
});

test("the header centers a read-only map on the building entrance", async () => {
  mockParams = { id: "N" };
  await renderDetail(<BuildingDetailScreen />);
  const map = await screen.findByTestId("building-entrance-map");
  const coordinate = { latitude: 47.58219, longitude: -122.1498188 };
  expect(map.props).toMatchObject({
    region: coordinate,
    zoomEnabled: false,
    scrollEnabled: false,
    pitchEnabled: false,
    rotateEnabled: false,
    toolbarEnabled: false,
  });
  expect(screen.getByTestId("building-entrance-pin").props.coordinate).toEqual(
    coordinate,
  );
});

test("an unmapped building with no floors still displays its details", async () => {
  jest.mocked(getBuildingById).mockResolvedValueOnce({
    ...mockBuildings[0],
    id: "X",
    name: "New Building",
    floors: [],
    rooms: [],
  });
  await renderDetail(<BuildingDetailScreen />);
  expect(
    await screen.findByText("Entrance location unavailable for New Building."),
  ).toBeOnTheScreen();
  expect(screen.queryByTestId("building-entrance-pin")).toBeNull();
  expect(screen.queryByTestId("floor-diagram")).toBeNull();
  expect(
    screen.getByText("No rooms listed for this building."),
  ).toBeOnTheScreen();
});

test("opening a specific room highlights that room and uses its ID for directions", async () => {
  const building = mockBuildings[0];
  const rooms = building.rooms.map((room) =>
    room.number === "L-205" ? { ...room, id: "selected-room" } : room,
  );
  jest.mocked(getBuildingById).mockResolvedValueOnce({ ...building, rooms });
  mockParams = { id: "L", roomId: "selected-room" };
  await renderDetail(<BuildingDetailScreen />);
  expect(await screen.findByRole("tab", { name: "Floor 2" })).toBeSelected();
  expect(
    within(screen.getByTestId("floor-diagram")).getByText("Room L-205"),
  ).toBeOnTheScreen();
  await fireEvent.press(
    screen.getByRole("button", { name: "Directions to L-205" }),
  );
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: "/navigate/[roomId]",
    params: { roomId: "selected-room" },
  });
});

test.each(["missing-building", undefined, ""])(
  "recovers safely from building ID %s",
  async (id) => {
    mockParams = { id };
    await renderDetail(<BuildingDetailScreen />);
    expect(await screen.findByText("Building not found")).toBeOnTheScreen();
    expect(screen.queryByRole("tab")).toBeNull();
    await fireEvent.press(
      screen.getByRole("button", { name: "Back to Search" }),
    );
    expect(mockReplace).toHaveBeenCalledWith("/search");
  },
);

test("accepts lowercase and array route parameters without showing another building's rooms", async () => {
  mockParams = { id: ["d"] };
  await renderDetail(<BuildingDetailScreen />);
  expect(
    await screen.findByText("D Building (Library Media Center)"),
  ).toBeOnTheScreen();
  expect(screen.getByText("D-101 · Main Library Desk")).toBeOnTheScreen();
  expect(screen.queryByText("L-101 · Lecture Hall")).toBeNull();
  expect(screen.queryByRole("tab", { name: "Floor 3" })).toBeNull();
});

test("handles an empty floor and updates to a floor with rooms", async () => {
  mockParams = { id: "N" };
  await renderDetail(<BuildingDetailScreen />);
  expect(
    await screen.findByText("No rooms listed on Floor 1."),
  ).toBeOnTheScreen();
  expect(
    within(screen.getByTestId("floor-diagram")).getByLabelText("Floor 1"),
  ).toBeSelected();
  expect(
    within(screen.getByTestId("floor-diagram")).queryByText(/^Room /),
  ).toBeNull();
  expect(screen.queryByRole("button", { name: /^Directions to / })).toBeNull();
  await fireEvent.press(screen.getByRole("tab", { name: "Floor 2" }));
  expect(screen.getByText("N-201 · Computer Science Lab")).toBeOnTheScreen();
  expect(screen.queryByText("No rooms listed on Floor 1.")).toBeNull();
  expect(
    within(screen.getByTestId("floor-diagram")).getByText("Room N-201"),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: "Directions to N-201" }),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("tab", { name: "Floor 1" }));
  expect(
    within(screen.getByTestId("floor-diagram")).getByLabelText("Floor 1"),
  ).toBeSelected();
  expect(
    within(screen.getByTestId("floor-diagram")).queryByText(/^Room /),
  ).toBeNull();
  expect(screen.queryByRole("button", { name: /^Directions to / })).toBeNull();
});

test("resets the selected floor when the building route changes", async () => {
  const result = await renderDetail(<BuildingDetailScreen />);
  await screen.findByText("L Building");
  await fireEvent.press(screen.getByRole("tab", { name: "Floor 3" }));
  mockParams = { id: "D" };
  await result.rerender(
    <QueryClientProvider client={queryClient}>
      <CampusProvider>
        <BuildingDetailScreen />
      </CampusProvider>
    </QueryClientProvider>,
  );
  expect(await screen.findByRole("tab", { name: "Floor 1" })).toBeSelected();
  expect(screen.getByText("D-101 · Main Library Desk")).toBeOnTheScreen();
});

test("supports pull-to-refresh on building details", async () => {
  await renderDetail(<BuildingDetailScreen />);
  await screen.findByText("L Building");

  (getBuildingById as jest.Mock).mockClear();

  const scrollView = screen.getByTestId("building-detail-scroll");
  const refreshControl = scrollView.props.refreshControl;
  expect(refreshControl).toBeDefined();

  await act(async () => {
    await refreshControl.props.onRefresh();
  });

  await waitFor(() => {
    expect(getBuildingById).toHaveBeenCalledTimes(1);
    expect(
      screen.getByTestId("building-detail-scroll").props.refreshControl.props
        .refreshing,
    ).toBe(false);
  });
});

test("the global accessibility preference filters rooms in building details", async () => {
  const preferences = jest
    .spyOn(campusPreferences, "useCampus")
    .mockReturnValue({
      accessibleOnly: true,
      avoidStairs: false,
      setAccessibleOnly: jest.fn(),
      setAvoidStairs: jest.fn(),
    });
  try {
    await renderDetail(<BuildingDetailScreen />);
    await fireEvent.press(await screen.findByRole("tab", { name: "Floor 2" }));
    expect(await screen.findByText("L-201 · Classroom")).toBeOnTheScreen();
    expect(screen.queryByText(/L-225/)).toBeNull();
    expect(screen.queryByText("Stairs allowed")).toBeNull();
  } finally {
    preferences.mockRestore();
  }
});
