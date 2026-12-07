import { getBuildings } from "@/api/building";
import Index from "@/app/(tabs)/index";
import campusPaths from "@/data/campus-paths.json";
import { CampusProvider } from "@/context/CampusContext";
import type { CampusBuilding } from "@/types/campus";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

jest.mock("@/api/building", () => ({
  getBuildings: jest.fn(),
}));

const mockNavigate = jest.fn();
const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ navigate: mockNavigate, push: mockPush }),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, right: 0, bottom: 34, left: 0 }),
}));

jest.mock("expo-image", () => ({ Image: "Image" }));

const mockBuildings: CampusBuilding[] = [
  {
    id: "D",
    code: "D",
    name: "D Building (Library Media Center)",
    category: "Library",
    hours: "Open until 8:00 PM",
    walk_time: "2 min walk",
    floors: [1, 2],
    tags: ["Accessible entry", "Elevator", "Study Spaces"],
    rooms: [],
  },
];

let queryClient: QueryClient;

async function renderHome(ui: React.ReactElement) {
  return await render(
    <QueryClientProvider client={queryClient}>
      <CampusProvider>{ui}</CampusProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  (getBuildings as jest.Mock).mockResolvedValue(mockBuildings);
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
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  queryClient.clear();
});

test("the campus map shows one real entrance per mapped catalog building", async () => {
  const ids = ["D", "L", "C", "N", "R", "unmapped"];
  const records = ids.map((id) => ({
    ...mockBuildings[0],
    id,
    code: id,
    name: id + " Building",
  }));
  jest.mocked(getBuildings).mockResolvedValueOnce(records);
  await renderHome(<Index />);
  await screen.findByText("D Building");
  expect(screen.getByTestId("home-map")).toBeOnTheScreen();
  expect(screen.getAllByTestId(/^building-pin-/)).toHaveLength(5);
  for (const id of ids.slice(0, 5)) {
    const door = campusPaths.features.find(
      (f) =>
        f.geometry.type === "Point" &&
        f.properties.buildingId === id &&
        f.properties.accessible,
    )!;
    const [longitude, latitude] = door.geometry.coordinates;
    expect(screen.getByTestId(`building-pin-${id}`).props.coordinate).toEqual({
      latitude,
      longitude,
    });
  }
  await fireEvent.press(
    screen.getByRole("button", { name: "Select unmapped Building" }),
  );
  expect(
    screen.getByRole("button", { name: "Directions to unmapped Building" }),
  ).toBeOnTheScreen();
});

test("pressing a marker selects its card and chip, and the chips update the pins", async () => {
  const r = { ...mockBuildings[0], id: "R", code: "R", name: "R Building" };
  jest.mocked(getBuildings).mockResolvedValueOnce([...mockBuildings, r]);
  await renderHome(<Index />);
  const rPin = await screen.findByTestId("building-pin-R");
  const { mockCamera } = jest.requireMock("react-native-maps");
  await fireEvent(screen.getByTestId("home-map"), "mapReady");
  expect(mockCamera.fitToCoordinates).toHaveBeenCalledWith(
    [
      screen.getByTestId("building-pin-D").props.coordinate,
      rPin.props.coordinate,
    ],
    expect.objectContaining({ animated: false }),
  );
  await fireEvent.press(rPin);
  expect(screen.getByText("R Building")).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: "Select R Building" }),
  ).toBeSelected();
  expect(screen.getByTestId("building-pin-R").props.zIndex).toBe(1);
  await fireEvent.press(screen.getByRole("button", { name: "Details" }));
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: "/building/[id]",
    params: { id: "R" },
  });
  await fireEvent.press(
    screen.getByRole("button", {
      name: "Select D Building (Library Media Center)",
    }),
  );
  expect(screen.getByTestId("building-pin-D").props.zIndex).toBe(1);
  expect(screen.getByTestId("building-pin-R").props.zIndex).toBe(0);
  expect(mockCamera.fitToCoordinates).toHaveBeenCalledTimes(1);
});

test("shows loading state while building info is fetching", async () => {
  (getBuildings as jest.Mock).mockImplementationOnce(
    () => new Promise(() => {}),
  );
  await renderHome(<Index />);

  expect(screen.getByText("Loading building info...")).toBeOnTheScreen();
});

test("shows error card and retries loading building info", async () => {
  (getBuildings as jest.Mock)
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce(mockBuildings);

  await renderHome(<Index />);

  expect(
    await screen.findByText("Could not load building info"),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Retry" }));

  expect(
    await screen.findByText("D Building (Library Media Center)"),
  ).toBeOnTheScreen();
});

test("shows the empty card when there are no buildings", async () => {
  (getBuildings as jest.Mock).mockResolvedValueOnce([]);
  await renderHome(<Index />);

  expect(await screen.findByText("No buildings available")).toBeOnTheScreen();
});

test("the map can start directions to a different building", async () => {
  const building = {
    ...mockBuildings[0],
    id: "R",
    code: "R",
    name: "R Building",
  };
  jest.mocked(getBuildings).mockResolvedValueOnce([...mockBuildings, building]);
  await renderHome(<Index />);
  await fireEvent.press(
    await screen.findByRole("button", { name: "Select R Building" }),
  );
  await fireEvent.press(
    screen.getByRole("button", { name: "Directions to R Building" }),
  );
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: "/navigate/[roomId]",
    params: { roomId: "R", target: "building" },
  });
});

test("opens the Search tab when the map search bar is pressed", async () => {
  await renderHome(<Index />);
  await screen.findByText("D Building (Library Media Center)");

  await fireEvent.press(
    screen.getByRole("button", { name: "Search building or room" }),
  );

  expect(mockNavigate).toHaveBeenCalledWith("/search");
});

test("the map card opens building details and entrance directions even without rooms", async () => {
  await renderHome(<Index />);

  expect(
    await screen.findByText("D Building (Library Media Center)"),
  ).toBeOnTheScreen();
  expect(screen.getByText("Library · 2 floors · 2 min walk")).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole("button", { name: "Details" }));

  expect(mockPush).toHaveBeenCalledWith({
    pathname: "/building/[id]",
    params: { id: "D" },
  });
  await fireEvent.press(
    screen.getByRole("button", {
      name: "Directions to D Building (Library Media Center)",
    }),
  );
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: "/navigate/[roomId]",
    params: { roomId: "D", target: "building" },
  });
});

test("filters map pins and destination cards, and tapping the active chip restores all buildings", async () => {
  jest.mocked(getBuildings).mockResolvedValueOnce([
    mockBuildings[0],
    {
      ...mockBuildings[0],
      id: "C",
      code: "C",
      name: "Student Union",
      category: "Dining",
      tags: ["Restrooms"],
    },
    {
      ...mockBuildings[0],
      id: "R",
      code: "R",
      name: "R Building",
      category: "Academic",
      tags: ["Restrooms"],
    },
  ]);
  await renderHome(<Index />);
  await screen.findByText("D Building (Library Media Center)");
  const filter = (name: string) =>
    fireEvent.press(screen.getByRole("button", { name: name + ", filter" }));
  await filter("Library");
  expect(screen.getAllByTestId(/^building-pin-/)).toHaveLength(1);
  expect(screen.getByTestId("building-pin-D")).toBeOnTheScreen();
  await filter("Food");
  expect(screen.getAllByTestId(/^building-pin-/)).toHaveLength(1);
  expect(screen.getByTestId("building-pin-C")).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: "Directions to Student Union" }),
  ).toBeOnTheScreen();
  await filter("Restrooms");
  expect(screen.getAllByTestId(/^building-pin-/)).toHaveLength(2);
  expect(screen.queryByTestId("building-pin-D")).toBeNull();
  await filter("Parking");
  expect(screen.queryAllByTestId(/^building-pin-/)).toHaveLength(0);
  expect(screen.getByTestId("parking-garage-pin")).toBeOnTheScreen();
  await filter("Parking");
  expect(screen.getAllByTestId(/^building-pin-/)).toHaveLength(3);
});
