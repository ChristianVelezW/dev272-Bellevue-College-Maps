import { getBuildings } from "@/api/building";
import Index from "@/app/(tabs)/index";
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

test("map screen shows the campus map placeholder", async () => {
  await renderHome(<Index />);

  expect(screen.getByText("Campus map coming soon")).toBeOnTheScreen();
  await screen.findByText("D Building (Library Media Center)");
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

test("starts with Library selected and switches the placeholder filter to Food", async () => {
  await renderHome(<Index />);
  await screen.findByText("D Building (Library Media Center)");

  const library = screen.getByRole("button", { name: "Library, filter" });
  const food = screen.getByRole("button", { name: "Food, filter" });
  expect(library).toBeSelected();

  await fireEvent.press(food);

  expect(food).toBeSelected();
  expect(library).not.toBeSelected();
});
