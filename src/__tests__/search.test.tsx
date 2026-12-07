import { getBuildings } from "@/api/building";
import SearchScreen from "@/app/(tabs)/search";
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
} from "@testing-library/react-native";

jest.mock("@/api/building", () => ({
  getBuildings: jest.fn(),
}));

const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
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
];

async function renderSearch(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });

  return await render(
    <QueryClientProvider client={queryClient}>
      <CampusProvider>{ui}</CampusProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  (getBuildings as jest.Mock).mockResolvedValue(mockBuildings);
});

afterEach(() => {
  jest.useRealTimers();
});

test("filters as you type and clears the query to restore results", async () => {
  await renderSearch(<SearchScreen />);
  await screen.findByText("L-101");

  const input = screen.getByLabelText("Search building or room");
  expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
  await fireEvent.changeText(input, "l-201");
  expect(screen.getByText("ROOMS · 1 RESULT")).toBeOnTheScreen();
  expect(screen.getByText("L-201")).toBeOnTheScreen();
  expect(screen.queryByText("L-101")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Clear search" }));
  expect(input).toHaveDisplayValue("");
  expect(screen.getByText("L-101")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
  await fireEvent.changeText(input, "no-such-room");
  expect(screen.getByText("No matching results")).toBeOnTheScreen();
});

test("retains category and accessibility filters and opens a room's building", async () => {
  await renderSearch(<SearchScreen />);
  await screen.findByText("L-201");

  await fireEvent.press(
    screen.getByRole("button", { name: "Buildings, filter" }),
  );
  expect(screen.queryByText("L-201")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Rooms, filter" }));
  expect(screen.queryByText("BUILDINGS")).toBeNull();
  expect(screen.getByText("L-225")).toBeOnTheScreen();
  await fireEvent.press(
    screen.getByRole("button", { name: "Accessible, filter" }),
  );
  expect(screen.queryByText("L-225")).toBeNull();
  await fireEvent.press(screen.getByText("L-201"));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: "/building/[id]",
    params: { id: "L", roomId: "L-201", floor: "2" },
  });
  expect(
    screen.getByRole("button", { name: "Search again for L-201" }),
  ).toBeOnTheScreen();
});

test("opens directions for the selected room or building directly from search", async () => {
  await renderSearch(<SearchScreen />);
  await fireEvent.press(
    await screen.findByRole("button", { name: "Directions to L-201" }),
  );
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: "/navigate/[roomId]",
    params: { roomId: "L-201" },
  });
  await fireEvent.press(
    screen.getByRole("button", { name: "Directions to L Building" }),
  );
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: "/navigate/[roomId]",
    params: { roomId: "L", target: "building" },
  });
});

test("remembers submitted searches once and recalls them across filters", async () => {
  await renderSearch(<SearchScreen />);
  await screen.findByText("L-201");

  const input = screen.getByLabelText("Search building or room");
  await fireEvent.changeText(input, "  L-201  ");
  await fireEvent(input, "submitEditing");
  await fireEvent.changeText(input, "l-201");
  await fireEvent(input, "submitEditing");
  expect(
    screen.getAllByRole("button", { name: /Search again for/i }),
  ).toHaveLength(1);
  await fireEvent.press(
    screen.getByRole("button", { name: "Buildings, filter" }),
  );
  await fireEvent.press(screen.getByRole("button", { name: "Clear search" }));
  await fireEvent.press(
    screen.getByRole("button", { name: "Search again for l-201" }),
  );
  expect(input).toHaveDisplayValue("l-201");
  expect(screen.getByRole("button", { name: "All, filter" })).toBeSelected();
  expect(screen.getByText("L-201")).toBeOnTheScreen();
});

test("renders loading indicator while campus data is still loading", async () => {
  (getBuildings as jest.Mock).mockImplementationOnce(
    () => new Promise(() => {}),
  );

  await renderSearch(<SearchScreen />);

  expect(screen.getByLabelText("Search building or room")).toBeOnTheScreen();
  expect(screen.getByText("Loading buildings and rooms...")).toBeOnTheScreen();
});

test("recovers safely with retry when fetching buildings fails", async () => {
  (getBuildings as jest.Mock)
    .mockRejectedValueOnce(new Error("Network connection failed"))
    .mockResolvedValueOnce(mockBuildings);

  await renderSearch(<SearchScreen />);

  expect(
    await screen.findByText("Unable to load campus data"),
  ).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole("button", { name: "Retry" }));

  expect(await screen.findByText("L-101")).toBeOnTheScreen();
});

test("renders empty campus message when no buildings are returned", async () => {
  (getBuildings as jest.Mock).mockResolvedValueOnce([]);

  await renderSearch(<SearchScreen />);

  expect(
    await screen.findByText("No campus locations available"),
  ).toBeOnTheScreen();
});

test("refreshes buildings and rooms on pull-to-refresh", async () => {
  await renderSearch(<SearchScreen />);
  await screen.findByText("L-101");

  (getBuildings as jest.Mock).mockClear();

  const flatList = screen.getByTestId("search-results-list");
  await act(async () => {
    await flatList.props.refreshControl.props.onRefresh();
  });

  await waitFor(() => {
    expect(getBuildings).toHaveBeenCalledTimes(1);
  });
});

test("the global accessibility preference filters rooms in search", async () => {
  const preferences = jest
    .spyOn(campusPreferences, "useCampus")
    .mockReturnValue({
      accessibleOnly: true,
      avoidStairs: false,
      setAccessibleOnly: jest.fn(),
      setAvoidStairs: jest.fn(),
    });
  try {
    await renderSearch(<SearchScreen />);
    expect(await screen.findByText("L-201")).toBeOnTheScreen();
    expect(screen.queryByText(/L-225/)).toBeNull();
  } finally {
    preferences.mockRestore();
  }
});
