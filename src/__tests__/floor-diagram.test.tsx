import { FloorDiagram } from "@/components/FloorDiagram";
import { render, screen } from "@testing-library/react-native";

test("sorts real floors from top to bottom, highlighting only the selected room", async () => {
  await render(
    <FloorDiagram
      floors={[0, 4, 2]}
      selectedFloor={2}
      roomNumber="B-204"
      hasElevator
      avoidStairs={false}
    />,
  );
  const levels = screen.getAllByLabelText(/^Floor /);
  expect(levels.map((row) => row.props.accessibilityLabel)).toEqual([
    "Floor 4",
    "Floor 2, room B-204",
    "Floor 0",
  ]);
  expect(levels[1]).toBeSelected();
  expect(levels[0]).not.toBeSelected();
  expect(screen.getByText("Room B-204")).toBeOnTheScreen();
  expect(screen.getByText("Elevator")).toBeOnTheScreen();
  expect(screen.getByText("Stairs allowed")).toBeOnTheScreen();
});

test("the stair preference hides stairs and an unlisted elevator is identified", async () => {
  await render(
    <FloorDiagram
      floors={[1, 2]}
      selectedFloor={1}
      hasElevator={false}
      avoidStairs
    />,
  );
  expect(screen.getByText("Elevator unconfirmed")).toBeOnTheScreen();
  expect(screen.queryByText("Stairs allowed")).toBeNull();
  expect(screen.queryByText(/^Room /)).toBeNull();
});
