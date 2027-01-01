import type { AsyncLocalStorage } from "node:async_hooks";
import { beforeEach, expect, it, vi } from "vitest";
import { createImportAction } from "./actions/create-import.server";
import { createImport as createImportFn } from "./imports.functions";

const session = { userId: "session-user", householdId: "session-household" };

// The action and the session have their own code and tests: only the glue runs here.
vi.mock("@/infra/auth/index.server", () => ({
	requireUser: vi.fn(async () => session),
}));
vi.mock("./actions/create-import.server", () => ({
	createImportAction: vi.fn(),
}));

const MAX_FILE_SIZE = 10 * 1024 * 1024; // the bucket's limit, see supabase/config.toml
const importId = "8d2b7c1e-93f4-4a6d-8c55-2e9b1a7f4c22";
const bankAccountId = "3f0c6d0e-6a0b-4b57-9a55-0d1f5f0f7a11";
const csv = new File(["Date;Libellé"], "export.csv", { type: "text/csv" });

// Server functions need a Start request context, which only a running server sets.
// The storage isn't exported by react-start, so reach it through its global symbol.
const createImport: typeof createImportFn = Object.assign(
	(opts: Parameters<typeof createImportFn>[0]) =>
		(globalThis as unknown as Record<symbol, AsyncLocalStorage<unknown>>)[
			Symbol.for("tanstack-start:start-storage-context")
		].run(
			{
				request: new Request("http://localhost", { method: "POST" }),
				startOptions: {},
				contextAfterGlobalMiddlewares: {},
				executedRequestMiddlewares: new Set(),
				handlerType: "serverFn",
			},
			() => createImportFn(opts),
		),
	createImportFn,
);

const formData = (fields: Record<string, string | File>) => {
	const data = new FormData();
	for (const [name, value] of Object.entries(fields)) {
		data.set(name, value);
	}
	return data;
};

beforeEach(() => {
	vi.mocked(createImportAction).mockReset().mockResolvedValue({ importId });
});

it("should create the import and return its id", async () => {
	const result = await createImport({
		data: formData({ bankAccountId, file: csv }),
	});

	expect(result).toEqual({ importId });
	expect(createImportAction).toHaveBeenCalledExactlyOnceWith({
		...session,
		bankAccountId,
		file: expect.objectContaining({ name: "export.csv", size: csv.size }),
	});
});

it("should ignore user and household ids sent by the client", async () => {
	await createImport({
		data: formData({
			bankAccountId,
			file: csv,
			userId: "attacker",
			householdId: "someone-else",
		}),
	});

	expect(createImportAction).toHaveBeenCalledExactlyOnceWith(
		expect.objectContaining(session),
	);
});

it.each<[string, Record<string, string | File>]>([
	["the bank account is missing", { file: csv }],
	["the bank account is not a uuid", { bankAccountId: "nope", file: csv }],
	["the file is missing", { bankAccountId }],
	["the file is a string", { bankAccountId, file: "export.csv" }],
	["the file is empty", { bankAccountId, file: new File([], "export.csv") }],
	[
		"the file is larger than 10 MiB",
		{
			bankAccountId,
			file: new File([new Uint8Array(MAX_FILE_SIZE + 1)], "export.csv"),
		},
	],
	[
		"the file is not a .csv",
		{ bankAccountId, file: new File(["%PDF"], "export.pdf") },
	],
])("should throw when %s", async (_, fields) => {
	await expect(createImport({ data: formData(fields) })).rejects.toThrow();
	expect(createImportAction).not.toHaveBeenCalled();
});

it("should accept a file of exactly 10 MiB and an uppercase extension", async () => {
	const file = new File([new Uint8Array(MAX_FILE_SIZE)], "EXPORT.CSV");

	expect(
		await createImport({ data: formData({ bankAccountId, file }) }),
	).toEqual({ importId });
});

it("should throw when the action fails", async () => {
	vi.mocked(createImportAction).mockRejectedValueOnce(new Error("S3 is down"));

	await expect(
		createImport({ data: formData({ bankAccountId, file: csv }) }),
	).rejects.toThrow();
});
