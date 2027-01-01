import { createFileRoute, Link } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { getBankAccounts } from "@/features/bank-accounts/bank-accounts.functions";
import { createImport } from "@/features/imports/imports.functions";
import {
	type ImportErrorCode,
	ImportSchema,
} from "@/features/imports/imports.schema";

export const Route = createFileRoute("/import")({
	loader: () => getBankAccounts(),
	component: ImportPage,
});

type Status =
	| { kind: "idle" }
	| { kind: "pending" }
	| { kind: "success" }
	| { kind: "error"; code: string };

const DEFAULT_ERROR = "The upload failed. Try again.";

const errorMessages: Record<ImportErrorCode, string> = {
	bank_account_invalid: "Choose a bank account.",
	file_missing: "Choose a file.",
	file_empty: "Choose a file that isn't empty.",
	file_too_large: "This file is larger than 10 MiB.",
	file_not_csv: "This file isn't a .csv.",
};

const fieldClassName =
	"block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const { useLoaderData } = Route;

function ImportPage() {
	const accounts = useLoaderData();
	const [status, setStatus] = useState<Status>({ kind: "idle" });

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();

		const data = new FormData(event.currentTarget);
		const result = ImportSchema.safeParse(Object.fromEntries(data));

		if (!result.success) {
			setStatus({ kind: "error", code: result.error.issues[0].message });

			return;
		}

		setStatus({ kind: "pending" });

		try {
			await createImport({ data });
			setStatus({ kind: "success" });
		} catch {
			setStatus({ kind: "error", code: "upload_failed" });
		}
	}

	return (
		<main className="mx-auto max-w-xl space-y-6 p-6">
			<Link to="/" className="text-sm text-muted-foreground hover:underline">
				← Dashboard
			</Link>
			<Card>
				<CardHeader>
					<CardTitle>
						<h1>Import a bank export</h1>
					</CardTitle>
					<CardDescription>Crédit Agricole CSV, up to 10 MiB.</CardDescription>
				</CardHeader>
				<CardContent>
					<form
						onSubmit={handleSubmit}
						onChange={() => setStatus({ kind: "idle" })}
						className="space-y-4"
					>
						<div className="space-y-1.5">
							<label htmlFor="bankAccountId" className="text-sm font-medium">
								Bank account
							</label>
							<select
								id="bankAccountId"
								name="bankAccountId"
								defaultValue=""
								className={fieldClassName}
							>
								<option value="" disabled>
									Choose an account
								</option>
								{accounts.map((account) => (
									<option key={account.id} value={account.id}>
										{account.name}
									</option>
								))}
							</select>
						</div>
						<div className="space-y-1.5">
							<label htmlFor="file" className="text-sm font-medium">
								CSV file
							</label>
							<input
								id="file"
								name="file"
								type="file"
								accept=".csv"
								className={fieldClassName}
							/>
						</div>
						<Button type="submit" disabled={status.kind === "pending"}>
							{status.kind === "pending" ? "Uploading…" : "Upload"}
						</Button>
						{status.kind === "error" && (
							<p role="alert" className="text-sm text-destructive">
								{errorMessages[status.code as ImportErrorCode] ?? DEFAULT_ERROR}
							</p>
						)}
						{status.kind === "success" && (
							<output className="block text-sm">File uploaded.</output>
						)}
					</form>
				</CardContent>
			</Card>
		</main>
	);
}
