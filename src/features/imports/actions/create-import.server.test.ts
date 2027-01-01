import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { db } from "@/infra/db/index.server";
import {
	bankAccountsTable,
	householdsTable,
	importsTable,
	usersTable,
} from "@/infra/db/schema";
import { putObject } from "@/infra/storage/index.server";
import { createImportAction } from "./create-import.server";

// Runs against the local database. Hoisted: the infra modules read env on import.
vi.hoisted(() => {
	process.loadEnvFile(".env.local");

	const { hostname } = new URL(process.env.DATABASE_URL ?? "");
	if (!["127.0.0.1", "localhost"].includes(hostname)) {
		throw new Error(`Refusing to test on a non-local database (${hostname})`);
	}
});

// Storage is mocked, so watch mode doesn't fill the bucket.
vi.mock("@/infra/storage/index.server", () => ({ putObject: vi.fn() }));

const userId = randomUUID();
const householdId = randomUUID();
const otherHouseholdId = randomUUID();
const bankAccountId = randomUUID();
const otherBankAccountId = randomUUID();

const bytes = await readFile("fixtures/credit-agricole.csv");
const file = new File([bytes], "credit-agricole.csv");
const input = { userId, householdId, bankAccountId, file };

const findImports = () =>
	db
		.select()
		.from(importsTable)
		.where(eq(importsTable.householdId, householdId));

beforeAll(async () => {
	await db.insert(usersTable).values({ id: userId, authSubject: userId });
	await db.insert(householdsTable).values([
		{ id: householdId, name: "Test" },
		{ id: otherHouseholdId, name: "Other" },
	]);
	await db.insert(bankAccountsTable).values([
		{ id: bankAccountId, householdId, name: "Mine", currency: "EUR" },
		{
			id: otherBankAccountId,
			householdId: otherHouseholdId,
			name: "Theirs",
			currency: "EUR",
		},
	]);
});

beforeEach(async () => {
	vi.mocked(putObject).mockReset();
	await db
		.delete(importsTable)
		.where(eq(importsTable.householdId, householdId));
});

afterAll(async () => {
	// Accounts and imports go with their household.
	await db.delete(householdsTable).where(eq(householdsTable.id, householdId));
	await db
		.delete(householdsTable)
		.where(eq(householdsTable.id, otherHouseholdId));
	await db.delete(usersTable).where(eq(usersTable.id, userId));
	await db.$client.end();
});

it("should reject an unknown bank account", async () => {
	await expect(
		createImportAction({ ...input, bankAccountId: randomUUID() }),
	).rejects.toThrow();
	expect(putObject).not.toHaveBeenCalled();
});

it("should reject another household's bank account", async () => {
	await expect(
		createImportAction({ ...input, bankAccountId: otherBankAccountId }),
	).rejects.toThrow();
	expect(putObject).not.toHaveBeenCalled();
});

it("should insert a pending import", async () => {
	const { importId } = await createImportAction(input);

	expect(await findImports()).toMatchObject([
		{
			id: importId,
			bankAccountId,
			uploadedBy: userId,
			fileName: "credit-agricole.csv",
			fileSha256: createHash("sha256").update(bytes).digest("hex"),
			parser: "credit_agricole_v1",
			status: "pending",
			error: null,
		},
	]);
});

it("should upload the file under the stored key", async () => {
	await createImportAction(input);

	const [row] = await findImports();
	expect(putObject).toHaveBeenCalledExactlyOnceWith(
		row?.storageKey,
		new Uint8Array(bytes),
	);
});

it("should mark the import failed, keep the cause and throw when the upload fails", async () => {
	vi.mocked(putObject).mockRejectedValueOnce(new Error("S3 is down"));

	await expect(createImportAction(input)).rejects.toThrow();
	expect(await findImports()).toMatchObject([
		{ status: "failed", error: expect.stringContaining("S3 is down") },
	]);
});
