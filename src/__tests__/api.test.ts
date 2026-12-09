import { getBuildingById, getBuildings } from "@/api/building";
import { createIssueReport } from "@/api/reports";
import { getRoomById, getRooms, getRoomsByBuildingId } from "@/api/rooms";
import {
  createSavedPlace,
  deleteSavedPlace,
  updateSavedPlace,
} from "@/api/savedPlaces";
import { supabase } from "@/lib/supabase";

jest.mock("@/lib/supabase", () => ({
  supabase: {
    from: jest.fn(),
    storage: {
      from: jest.fn(),
    },
  },
}));

const mockSingle = jest.fn();
const mockMaybeSingle = jest.fn();
const mockOrder = jest.fn();
const mockIlike = jest.fn(() => ({ maybeSingle: mockMaybeSingle }));
const mockSelectEq = jest.fn(() => ({
  order: mockOrder,
  maybeSingle: mockMaybeSingle,
}));
const mockSelect = jest.fn(() => ({
  single: mockSingle,
  order: mockOrder,
  ilike: mockIlike,
  eq: mockSelectEq,
}));
const mockInsert = jest.fn(() => ({ select: mockSelect }));
const mockUpdateEq = jest.fn(() => ({ select: mockSelect }));
const mockUpdate = jest.fn(() => ({ eq: mockUpdateEq }));
const mockDeleteEq = jest.fn();
const mockDelete = jest.fn(() => ({ eq: mockDeleteEq }));
const mockStorageUpload = jest.fn();
const mockStorageRemove = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  (supabase.from as jest.Mock).mockReturnValue({
    select: mockSelect,
    insert: mockInsert,
    update: mockUpdate,
    delete: mockDelete,
  });
  (supabase.storage.from as jest.Mock).mockReturnValue({
    upload: mockStorageUpload,
    remove: mockStorageRemove,
  });
  mockStorageUpload.mockResolvedValue({ error: null });
  mockStorageRemove.mockResolvedValue({ error: null });
});

describe("Issue Report Validation & Submission (createIssueReport)", () => {
  test("rejects blank or whitespace-only descriptions before calling Supabase", async () => {
    await expect(
      createIssueReport({
        category: "Bug",
        building_id: "L",
        description: "   ",
      }),
    ).rejects.toThrow("Issue description cannot be empty.");

    expect(supabase.from).not.toHaveBeenCalled();
  });

  test("rejects descriptions shorter than 20 characters", async () => {
    await expect(
      createIssueReport({
        category: "Bug",
        building_id: "L",
        description: "Too short",
      }),
    ).rejects.toThrow("Description must be at least 20 characters.");

    expect(supabase.from).not.toHaveBeenCalled();
  });

  test("rejects descriptions longer than 300 characters", async () => {
    await expect(
      createIssueReport({
        category: "Bug",
        building_id: "L",
        description: "A".repeat(301),
      }),
    ).rejects.toThrow("Description cannot exceed 300 characters.");

    expect(supabase.from).not.toHaveBeenCalled();
  });

  test("trims description, inserts valid report, and returns mapped IssueReport", async () => {
    const mockRow = {
      id: "rep-1",
      category: "Wrong Information" as const,
      building_id: "D",
      room_id: null,
      description: "The building hours changed on Friday",
      photo_path: null,
      created_at: "2026-11-24T12:00:00.000Z",
    };

    mockSingle.mockResolvedValueOnce({
      data: mockRow,
      error: null,
    });

    const result = await createIssueReport({
      category: "Wrong Information",
      building_id: "D",
      description: "  The building hours changed on Friday  ",
    });

    expect(supabase.from).toHaveBeenCalledWith("reports");
    expect(mockInsert).toHaveBeenCalledWith({
      category: "Wrong Information",
      building_id: "D",
      room_id: null,
      description: "The building hours changed on Friday",
    });
    expect(result).toEqual(mockRow);
  });

  test("throws a descriptive error when Supabase insert fails", async () => {
    mockSingle.mockResolvedValueOnce({
      data: null,
      error: { message: "permission denied" },
    });

    await expect(
      createIssueReport({
        category: "Bug",
        building_id: "L",
        description: "The building map pin is showing the wrong location",
      }),
    ).rejects.toThrow("Failed to submit issue report: permission denied");
  });

  test("uploads a browser photo and saves its storage path", async () => {
    const mockRow = {
      id: "rep-photo-1",
      category: "Bug" as const,
      building_id: "L",
      room_id: null,
      description: "The building map pin is showing the wrong location",
      photo_path: "reports/test-photo.jpg",
      created_at: "2026-11-24T12:00:00.000Z",
    };
    mockSingle.mockResolvedValueOnce({
      data: mockRow,
      error: null,
    });

    const browserFile = new Blob(["test image"], {
      type: "image/jpeg",
    });

    const result = await createIssueReport({
      category: "Bug",
      building_id: "L",
      description: "The building map pin is showing the wrong location",
      photo: {
        uri: "blob:test-image",
        mimeType: "image/jpeg",
        file: browserFile,
      },
    });

    expect(supabase.storage.from).toHaveBeenCalledWith("report-photos");
    expect(mockStorageUpload).toHaveBeenCalledWith(
      expect.stringMatching(/^reports\//),
      browserFile,
      expect.objectContaining({
        contentType: "image/jpeg",
        upsert: false,
      }),
    );
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        photo_path: expect.stringMatching(/^reports\//),
      }),
    );
    expect(result.photo_path).toBe("reports/test-photo.jpg");
  });

  test("rejects an empty photo before uploading", async () => {
    const emptyPhoto = new Blob([], {
      type: "image/jpeg",
    });
    await expect(
      createIssueReport({
        category: "Bug",
        building_id: "L",
        description: "The building map pin is showing the wrong location",
        photo: {
          uri: "blob:empty-image",
          mimeType: "image/jpeg",
          file: emptyPhoto,
        },
      }),
    ).rejects.toThrow("The selected photo is empty.");

    expect(mockStorageUpload).not.toHaveBeenCalled();
    expect(mockInsert).not.toHaveBeenCalled();
  });

  test("throws an error when photo upload fails", async () => {
    mockStorageUpload.mockResolvedValueOnce({
      error: { message: "Storage upload failed" },
    });
    const photo = new Blob(["test image"], {
      type: "image/jpeg",
    });
    await expect(
      createIssueReport({
        category: "Bug",
        building_id: "L",
        description: "The building map pin is showing the wrong location",
        photo: {
          uri: "blob:test-image",
          mimeType: "image/jpeg",
          file: photo,
        },
      }),
    ).rejects.toThrow("Failed to upload photo: Storage upload failed");

    expect(mockStorageUpload).toHaveBeenCalledTimes(1);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  test("throws an error when report insertion fails after photo upload", async () => {
    mockSingle.mockResolvedValueOnce({
      data: null,
      error: { message: "database unavailable" },
    });
    const photo = new Blob(["test image"], {
      type: "image/jpeg",
    });

    await expect(
      createIssueReport({
        category: "Bug",
        building_id: "L",
        description: "The building map pin is showing the wrong location",
        photo: {
          uri: "blob:test-image",
          mimeType: "image/jpeg",
          file: photo,
        },
      }),
    ).rejects.toThrow("Failed to submit issue report: database unavailable");

    expect(mockStorageUpload).toHaveBeenCalledTimes(1);
    expect(mockInsert).toHaveBeenCalledTimes(1);
  });
});

describe("Saved Place Submission (createSavedPlace)", () => {
  test("inserts a valid saved place and defaults optional label to null", async () => {
    const mockRow = {
      id: "sp-10",
      building_id: "L",
      room_id: "L-201",
      label: null,
      location_type: "Classroom" as const,
      notes: null,
      created_at: "2026-11-24T12:05:00.000Z",
    };

    mockSingle.mockResolvedValueOnce({
      data: mockRow,
      error: null,
    });

    const result = await createSavedPlace({
      building_id: "L",
      room_id: "L-201",
      label: null,
      location_type: "Classroom",
      notes: null,
    });

    expect(supabase.from).toHaveBeenCalledWith("saved_places");
    expect(mockInsert).toHaveBeenCalledWith({
      building_id: "L",
      room_id: "L-201",
      label: null,
      location_type: "Classroom",
      notes: null,
    });
    expect(result).toEqual(mockRow);
  });

  test("throws a descriptive error when saving a place fails", async () => {
    mockSingle.mockResolvedValueOnce({
      data: null,
      error: { message: "foreign key violation" },
    });

    await expect(
      createSavedPlace({
        building_id: "INVALID",
        room_id: "INVALID-101",
        label: "Class",
        location_type: "Classroom",
        notes: null,
      }),
    ).rejects.toThrow("Failed to save place: foreign key violation");
  });
});

describe("Saved Place Update & Deletion (updateSavedPlace & deleteSavedPlace)", () => {
  test("updates a saved place label by id and returns the mapped record", async () => {
    const mockRow = {
      id: "sp-10",
      building_id: "L",
      room_id: "L-201",
      label: "Updated Study Spot",
      location_type: "Study Spot" as const,
      notes: null,
      created_at: "2026-11-24T12:05:00.000Z",
    };

    mockSingle.mockResolvedValueOnce({
      data: mockRow,
      error: null,
    });

    const result = await updateSavedPlace("sp-10", {
      label: "Updated Study Spot",
    });

    expect(supabase.from).toHaveBeenCalledWith("saved_places");
    expect(mockUpdate).toHaveBeenCalledWith({
      label: "Updated Study Spot",
    });
    expect(mockUpdateEq).toHaveBeenCalledWith("id", "sp-10");
    expect(result).toEqual(mockRow);
  });

  test("throws a descriptive error when updating a saved place fails", async () => {
    mockSingle.mockResolvedValueOnce({
      data: null,
      error: { message: "row not found" },
    });

    await expect(
      updateSavedPlace("missing-id", {
        label: "New Label",
      }),
    ).rejects.toThrow("Failed to update saved place: row not found");
  });

  test("deletes a saved place by id", async () => {
    mockDeleteEq.mockResolvedValueOnce({
      error: null,
    });

    await expect(deleteSavedPlace("sp-10")).resolves.toBeUndefined();

    expect(supabase.from).toHaveBeenCalledWith("saved_places");
    expect(mockDelete).toHaveBeenCalledTimes(1);
    expect(mockDeleteEq).toHaveBeenCalledWith("id", "sp-10");
  });

  test("throws a descriptive error when deleting a saved place fails", async () => {
    mockDeleteEq.mockResolvedValueOnce({
      error: { message: "delete restricted" },
    });

    await expect(deleteSavedPlace("sp-10")).rejects.toThrow(
      "Failed to delete saved place: delete restricted",
    );
  });
});

describe("Buildings & Rooms API (getBuildings, getBuildingById, getRooms, getRoomById)", () => {
  test("getBuildings fetches and maps buildings with nested rooms", async () => {
    mockOrder.mockResolvedValueOnce({
      data: [
        {
          id: "L",
          code: "L",
          name: "L Building",
          category: "Academic",
          hours: "Open until 10:00 PM",
          walk_time: "4 min walk",
          floors: [1, 2],
          tags: ["Elevator"],
          created_at: "2026-11-01T00:00:00.000Z",
          rooms: [
            {
              id: "L-101",
              building_id: "L",
              number: "L-101",
              name: "Lecture Hall",
              floor: 1,
              type: "Classroom",
              is_accessible: true,
              created_at: "2026-11-01T00:00:00.000Z",
            },
          ],
        },
      ],
      error: null,
    });

    const result = await getBuildings();

    expect(supabase.from).toHaveBeenCalledWith("buildings");
    expect(mockSelect).toHaveBeenCalledWith("*, rooms(*)");
    expect(mockOrder).toHaveBeenCalledWith("name", { ascending: true });
    expect(result).toEqual([
      {
        id: "L",
        code: "L",
        name: "L Building",
        category: "Academic",
        hours: "Open until 10:00 PM",
        walk_time: "4 min walk",
        floors: [1, 2],
        tags: ["Elevator"],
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
        ],
      },
    ]);
  });

  test("getBuildings throws a descriptive error when Supabase fails", async () => {
    mockOrder.mockResolvedValueOnce({
      data: null,
      error: { message: "connection timeout" },
    });

    await expect(getBuildings()).rejects.toThrow(
      "Failed to load buildings: connection timeout",
    );
  });

  test("getBuildingById returns null for blank IDs without querying Supabase", async () => {
    await expect(getBuildingById("   ")).resolves.toBeNull();
    expect(supabase.from).not.toHaveBeenCalled();
  });

  test("getBuildingById trims ID, queries case-insensitively, and returns null when missing", async () => {
    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: "D",
        code: "D",
        name: "D Building",
        category: "Library",
        hours: "Open until 8:00 PM",
        walk_time: "2 min walk",
        floors: [1, 2],
        tags: [],
        created_at: "2026-11-01T00:00:00.000Z",
        rooms: null,
      },
      error: null,
    });

    const found = await getBuildingById(" d ");
    expect(mockIlike).toHaveBeenCalledWith("id", "d");
    expect(found?.id).toBe("D");
    expect(found?.rooms).toEqual([]);

    mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await expect(getBuildingById("UNKNOWN")).resolves.toBeNull();
  });

  test("getBuildingById throws a descriptive error when Supabase fails", async () => {
    mockMaybeSingle.mockResolvedValueOnce({
      data: null,
      error: { message: "query error" },
    });

    await expect(getBuildingById("L")).rejects.toThrow(
      'Failed to load building "L": query error',
    );
  });

  test("getRooms and getRoomsByBuildingId fetch and map rooms", async () => {
    const mockRoomRow = {
      id: "L-201",
      building_id: "L",
      number: "L-201",
      name: "Classroom",
      floor: 2,
      type: "Classroom",
      is_accessible: true,
      created_at: "2026-11-01T00:00:00.000Z",
    };

    mockOrder.mockResolvedValueOnce({ data: [mockRoomRow], error: null });
    const allRooms = await getRooms();
    expect(supabase.from).toHaveBeenCalledWith("rooms");
    expect(allRooms).toHaveLength(1);
    expect(allRooms[0].number).toBe("L-201");

    mockOrder.mockResolvedValueOnce({ data: [mockRoomRow], error: null });
    const buildingRooms = await getRoomsByBuildingId("L");
    expect(mockSelectEq).toHaveBeenCalledWith("building_id", "L");
    expect(buildingRooms).toHaveLength(1);
  });

  test("getRoomById returns mapped room, null when not found, and throws on error", async () => {
    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: "L-201",
        building_id: "L",
        number: "L-201",
        name: "Classroom",
        floor: 2,
        type: "Classroom",
        is_accessible: true,
        created_at: "2026-11-01T00:00:00.000Z",
      },
      error: null,
    });

    const room = await getRoomById("L-201");
    expect(mockSelectEq).toHaveBeenCalledWith("id", "L-201");
    expect(room?.name).toBe("Classroom");

    mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await expect(getRoomById("MISSING")).resolves.toBeNull();

    mockMaybeSingle.mockResolvedValueOnce({
      data: null,
      error: { message: "rooms unavailable" },
    });
    await expect(getRoomById("L-201")).rejects.toThrow(
      'Failed to load room "L-201": rooms unavailable',
    );
  });
});
