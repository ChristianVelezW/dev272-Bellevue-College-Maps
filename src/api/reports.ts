import { supabase } from "@/lib/supabase";
import { CreateIssueReportInput, IssueReport, ReportRow } from "@/types/campus";
import { File as ExpoFile } from "expo-file-system";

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

async function uploadReportPhoto(
  photo: NonNullable<CreateIssueReportInput["photo"]>,
): Promise<string> {
  try {
    let imageData: Blob | Uint8Array;
    if (photo.file) {
      imageData = photo.file;

      if (photo.file.size === 0) {
        throw new Error("The selected photo is empty.");
      }
    } else {
      const file = new ExpoFile(photo.uri);
      imageData = await file.bytes();

      if (imageData.length === 0) {
        throw new Error("The selected photo is empty.");
      }
    }

    const mimeType = photo.mimeType || photo.file?.type || "image/jpeg";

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

  if (error) {
    throw new Error(`Failed to submit issue report: ${error.message}`);
  }

  return mapReportRow(data as ReportRow);
}
