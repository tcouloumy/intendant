import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { getBankAccounts } from "@/features/bank-accounts/bank-accounts.functions";

export const Route = createFileRoute("/")({
	component: Dashboard,
	loader: () => getBankAccounts(),
});

const placeholders = [
	{ title: "Balance", description: "All accounts" },
	{ title: "Spending", description: "This month" },
	{ title: "To review", description: "Uncategorized transactions" },
];

const { useLoaderData } = Route;

function Dashboard() {
	const accounts = useLoaderData();

	return (
		<main className="mx-auto max-w-5xl space-y-6 p-6">
			<header className="flex items-center justify-between">
				<h1 className="font-heading text-2xl font-semibold">Intendant</h1>
				<Button asChild>
					<Link to="/import">Import CSV</Link>
				</Button>
			</header>
			<section className="grid gap-4 sm:grid-cols-3">
				{placeholders.map((p) => (
					<Card key={p.title}>
						<CardHeader>
							<CardTitle>{p.title}</CardTitle>
							<CardDescription>{p.description}</CardDescription>
						</CardHeader>
						<CardContent className="text-3xl font-semibold text-muted-foreground">
							—
						</CardContent>
					</Card>
				))}
			</section>

			<section>
				{accounts.map((account) => (
					<Card key={account.id}>
						<CardHeader>
							<CardTitle>{account.name}</CardTitle>
						</CardHeader>
						<CardContent className="text-3xl font-semibold text-muted-foreground">
							—
						</CardContent>
					</Card>
				))}
			</section>
		</main>
	);
}
