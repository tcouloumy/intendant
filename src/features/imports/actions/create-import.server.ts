import { createHash, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/infra/db/index.server";
import { bankAccountsTable, importsTable } from "@/infra/db/schema";
import { putObject } from "@/infra/storage/index.server";
import { creditAgricoleParser } from "../parsers/credit-agricole";

export async function createImportAction({
	userId,
	householdId,
	bankAccountId,
	file,
}: {
	userId: string;
	householdId: string;
	bankAccountId: string;
	file: File;
}) {
	const [bankAccount] = await db
		.select({
			id: bankAccountsTable.id,
		})
		.from(bankAccountsTable)
		.where(
			and(
				eq(bankAccountsTable.id, bankAccountId),
				eq(bankAccountsTable.householdId, householdId),
			),
		);

	if (!bankAccount) {
		throw new Error(`Bank account not found in the household`);
	}

	const bytes = new Uint8Array(await file.arrayBuffer());
	const fileSha256 = createHash("sha256").update(bytes).digest("hex");
	const importId = randomUUID();
	const storageKey = `${householdId}/${importId}.csv`;

	await db.insert(importsTable).values({
		id: importId,
		householdId,
		bankAccountId,
		uploadedBy: userId,
		storageKey,
		fileName: file.name,
		fileSha256,
		// TODO(p1oEOQry): determine earlier when a second bank is supported
		parser: creditAgricoleParser.id,
		status: "pending",
	});

	try {
		await putObject(storageKey, bytes);
	} catch (e) {
		await db
			.update(importsTable)
			.set({
				status: "failed",
				error: e instanceof Error ? e.message : String(e),
			})
			.where(eq(importsTable.id, importId));

		throw new Error("Failed to import object into storage", { cause: e });
	}

	return { importId };
}
