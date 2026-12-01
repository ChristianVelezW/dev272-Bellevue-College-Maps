import { supabase } from "@/lib/supabase";
import { CreateIssueReportInput, IssueReport, ReportRow } from "@/types/campus";
import { File as ExpoFile } from "expo-file-system";

// Converts reports table row into object
export function mapReportRow(row: ReportRow): IssueReport {
  return {
    id: row.id,
    category: row.category,
    building_id: row.building_id,
    room_id: row.room_id,
    description: row.description,
    photo_path: row.photo_path ?? null,
    created_at: row.created_at,
  };
}

// Fetches all submitted reports, ordered by newest
export async function getIssueReports(): Promise<IssueReport[]> {
  const { data, error } = await supabase
    .from("reports")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to load issue report: ${error.message}`);
  }

  return ((data as ReportRow[] | null) ?? []).map(mapReportRow);
}

// Uploads an optional photo to Supabase Storage
async function uploadReportPhoto(
  photo: NonNullable<CreateIssueReportInput["photo"]>,
): Promise<string> {
  try {
    // Read the selected image directly from the device
    const file = new ExpoFile(photo.uri);
    const imageData = await file.bytes();

    if (imageData.length === 0) {
      throw new Error("The selected photo is empty.");
    }

    const mimeType = photo.mimeType || "image/jpeg";

    const extension =
      mimeType === "image/png"
        ? "png"
        : mimeType === "image/webp"
          ? "webp"
          : mimeType === "image/heic"
            ? "heic"
            : "jpg";

    const fileName = `${Date.now()}-${Math.random()
      .toString(36)
      .substring(2, 10)}.${extension}`;

    const photoPath = `reports/${fileName}`;

    // Upload the image to Supabase Storage
    const { error } = await supabase.storage
      .from("report-photos")
      .upload(photoPath, imageData, {
        contentType: mimeType,
        upsert: false,
      });

    if (error) {
      throw new Error(`Failed to upload photo: ${error.message}`);
    }

    return photoPath;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }

    throw new Error("Unable to read or upload the selected photo.");
  }
}

// Validates the report, uploads its optional photo,
// and inserts the report into the database.
export async function createIssueReport(
  input: CreateIssueReportInput,
): Promise<IssueReport> {
  const trimmedDescription = input.description.trim();

  if (!trimmedDescription) {
    throw new Error("Issue description cannot be empty.");
  }

  if (trimmedDescription.length < 20) {
    throw new Error("Description must be at least 20 characters.");
  }

  if (trimmedDescription.length > 300) {
    throw new Error("Description cannot exceed 300 characters.");
  }

  // Upload the photo first so its path can be saved with the report.
  const photoPath = input.photo ? await uploadReportPhoto(input.photo) : null;

  const { data, error } = await supabase
    .from("reports")
    .insert({
      category: input.category,
      building_id: input.building_id,
      room_id: input.room_id ?? null,
      description: trimmedDescription,
      ...(photoPath ? { photo_path: photoPath } : {}),
    })
    .select("*")
    .single();

  // Remove the uploaded photo if the report couldn't be created.
  if (error) {
    if (photoPath) {
      await supabase.storage.from("report-photos").remove([photoPath]);
    }

    throw new Error(`Failed to submit issue report: ${error.message}`);
  }

  return mapReportRow(data as ReportRow);
}
