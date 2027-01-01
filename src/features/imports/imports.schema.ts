import { z } from "zod";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export const ImportSchema = z.object({
	bankAccountId: z.uuid("bank_account_invalid"),
	file: z
		.file("file_missing")
		.min(1, "file_empty")
		.max(MAX_FILE_SIZE, "file_too_large")
		.refine((file) => file.name.toLowerCase().endsWith(".csv"), "file_not_csv"),
});
