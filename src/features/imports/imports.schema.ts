import { z } from "zod";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Zod messages are codes: the UI maps each one to text.
const importErrors = {
	bankAccountInvalid: "bank_account_invalid",
	fileMissing: "file_missing",
	fileEmpty: "file_empty",
	fileTooLarge: "file_too_large",
	fileNotCsv: "file_not_csv",
} as const;

export type ImportErrorCode = (typeof importErrors)[keyof typeof importErrors];

export const ImportSchema = z.object({
	bankAccountId: z.uuid(importErrors.bankAccountInvalid),
	file: z
		.file(importErrors.fileMissing)
		.min(1, importErrors.fileEmpty)
		.max(MAX_FILE_SIZE, importErrors.fileTooLarge)
		.refine(
			(file) => file.name.toLowerCase().endsWith(".csv"),
			importErrors.fileNotCsv,
		),
});
