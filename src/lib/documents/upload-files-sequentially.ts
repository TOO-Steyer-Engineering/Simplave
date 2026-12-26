export type SequentialUploadResult = {
  success: boolean;
  error: string | null;
};

export type SequentialUploadFailure = {
  name: string;
  error: string;
};

export type SequentialUploadSummary = {
  success: boolean;
  uploaded: number;
  failed: SequentialUploadFailure[];
};

export async function uploadFilesSequentially(
  files: File[],
  uploadOne: (file: File) => Promise<SequentialUploadResult>,
): Promise<SequentialUploadSummary> {
  let uploaded = 0;
  const failed: SequentialUploadFailure[] = [];

  for (const file of files) {
    const result = await uploadOne(file);
    if (result.success) {
      uploaded += 1;
      continue;
    }
    failed.push({ name: file.name, error: result.error ?? "failed" });
    if (result.error === "max_count_reached") break;
  }

  return {
    success: uploaded > 0,
    uploaded,
    failed,
  };
}
