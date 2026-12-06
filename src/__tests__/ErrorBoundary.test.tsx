import { getBuildings } from "@/api/building";
import SearchScreen from "@/app/(tabs)/search";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { CampusProvider } from "@/context/CampusContext";
import type { CampusBuilding } from "@/types/campus";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

jest.mock("@/api/building", () => ({
  getBuildings: jest.fn(),
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, right: 0, bottom: 34, left: 0 }),
}));

jest.mock("expo-image", () => ({ Image: "Image" }));

function ThrowRenderError({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error("Simulated render crash");
  }
  return <Text>Recovered Screen Content</Text>;
}

describe("ErrorBoundary", () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  test("renders children normally when no render error occurs", async () => {
    await render(
      <ErrorBoundary>
        <ThrowRenderError shouldThrow={false} />
      </ErrorBoundary>,
    );

    expect(screen.getByText("Recovered Screen Content")).toBeOnTheScreen();
    expect(screen.queryByTestId("error-boundary-fallback")).toBeNull();
  });

  test("catches render errors, displays fallback UI, and recovers on Try Again", async () => {
    const onReset = jest.fn();
    let shouldThrow = true;

    function ThrowFromFlag() {
      if (shouldThrow) {
        throw new Error("Simulated render crash");
      }
      return <Text>Recovered Screen Content</Text>;
    }

    await render(
      <ErrorBoundary
        onReset={() => {
          shouldThrow = false;
          onReset();
        }}
      >
        <ThrowFromFlag />
      </ErrorBoundary>,
    );

    expect(screen.getByTestId("error-boundary-fallback")).toBeOnTheScreen();
    expect(screen.getByText("Something went wrong")).toBeOnTheScreen();
    expect(screen.getByText("Simulated render crash")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Try Again" }));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Recovered Screen Content")).toBeOnTheScreen();
    expect(screen.queryByTestId("error-boundary-fallback")).toBeNull();
  });
  test("isolates unexpected runtime render errors inside SearchScreen and recovers", async () => {
    const malformedBuildings = [
      {
        id: "L",
        code: "L",
        name: "L Building",
        category: "Academic",
        hours: "Open until 10:00 PM",
        walk_time: "4 min walk",
        floors: null,
        tags: [],
        rooms: [],
      },
    ] as unknown as CampusBuilding[];

    const validBuildings: CampusBuilding[] = [
      {
        id: "L",
        code: "L",
        name: "L Building",
        category: "Academic",
        hours: "Open until 10:00 PM",
        walk_time: "4 min walk",
        floors: [1, 2],
        tags: ["Accessible entry"],
        rooms: [],
      },
    ];

    (getBuildings as jest.Mock)
      .mockResolvedValueOnce(malformedBuildings)
      .mockResolvedValueOnce(validBuildings);

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          gcTime: 0,
        },
      },
    });

    await render(
      <QueryClientProvider client={queryClient}>
        <CampusProvider>
          <SearchScreen />
        </CampusProvider>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByTestId("error-boundary-fallback"),
    ).toBeOnTheScreen();
    expect(screen.getByText("Something went wrong")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("L Building")).toBeOnTheScreen();
  });
});
