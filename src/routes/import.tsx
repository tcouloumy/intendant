import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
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

const errorMessages: Record<ImportErrorCode, string> = {
	bank_account_invalid: "Choose a bank account.",
	file_missing: "Choose a file.",
	file_empty: "Choose a file that isn't empty.",
	file_too_large: "This file is larger than 10 MiB.",
	file_not_csv: "This file isn't a .csv.",
};

const fieldClassName =
	"block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const defaultValues: { bankAccountId: string; file: File | undefined } = {
	bankAccountId: "",
	file: undefined,
};

const { useLoaderData } = Route;

function ImportPage() {
	const accounts = useLoaderData();
	const [outcome, setOutcome] = useState<"success" | "failed" | null>(null);

	const form = useForm({
		defaultValues,
		validators: { onSubmit: ImportSchema },
		onSubmit: async ({ value }) => {
			setOutcome(null);

			// parse only narrows the type of `file`
			const { bankAccountId, file } = ImportSchema.parse(value);
			const data = new FormData();
			data.set("bankAccountId", bankAccountId);
			data.set("file", file);

			try {
				await createImport({ data });
				setOutcome("success");
			} catch {
				setOutcome("failed");
			}
		},
	});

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
						className="space-y-4"
						onSubmit={(event) => {
							event.preventDefault();
							form.handleSubmit();
						}}
						onChange={() => setOutcome(null)}
					>
						<form.Field name="bankAccountId">
							{(field) => (
								<div className="space-y-1.5">
									<label htmlFor={field.name} className="text-sm font-medium">
										Bank account
									</label>
									<select
										id={field.name}
										value={field.state.value}
										onBlur={field.handleBlur}
										onChange={(event) => field.handleChange(event.target.value)}
										aria-invalid={!field.state.meta.isValid}
										aria-describedby={`${field.name}-error`}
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
									<FieldError
										id={`${field.name}-error`}
										code={field.state.meta.errors[0]?.message}
									/>
								</div>
							)}
						</form.Field>
						<form.Field name="file">
							{(field) => (
								<div className="space-y-1.5">
									<label htmlFor={field.name} className="text-sm font-medium">
										CSV file
									</label>
									<input
										id={field.name}
										type="file"
										accept=".csv"
										onBlur={field.handleBlur}
										onChange={(event) =>
											field.handleChange(event.target.files?.[0])
										}
										aria-invalid={!field.state.meta.isValid}
										aria-describedby={`${field.name}-error`}
										className={fieldClassName}
									/>
									<FieldError
										id={`${field.name}-error`}
										code={field.state.meta.errors[0]?.message}
									/>
								</div>
							)}
						</form.Field>
						<form.Subscribe selector={(state) => state.isSubmitting}>
							{(isSubmitting) => (
								<Button type="submit" disabled={isSubmitting}>
									{isSubmitting ? "Uploading…" : "Upload"}
								</Button>
							)}
						</form.Subscribe>
						{outcome === "failed" && (
							<p role="alert" className="text-sm text-destructive">
								The upload failed. Try again.
							</p>
						)}
						{outcome === "success" && (
							<output className="block text-sm">File uploaded.</output>
						)}
					</form>
				</CardContent>
			</Card>
		</main>
	);
}

function FieldError({ id, code }: { id: string; code: string | undefined }) {
	if (!code) {
		return null;
	}

	return (
		<p id={id} role="alert" className="text-sm text-destructive">
			{errorMessages[code as ImportErrorCode]}
		</p>
	);
}
