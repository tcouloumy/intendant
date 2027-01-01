import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "../../infra/auth/auth.functions";
import { createImportAction } from "./actions/create-import.server";
import { ImportSchema } from "./imports.schema";

const CreateImportSchema = z
	.instanceof(FormData)
	.transform((data) => Object.fromEntries(data))
	.pipe(ImportSchema);

export const createImport = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(CreateImportSchema)
	.handler(({ context, data }) => {
		return createImportAction({
			userId: context.session.userId,
			householdId: context.session.householdId,
			bankAccountId: data.bankAccountId,
			file: data.file,
		});
	});
