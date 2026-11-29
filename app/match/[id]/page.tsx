import { redirect } from "next/navigation";

interface MatchAliasProps {
  params: Promise<{ id: string }>;
}

export default async function MatchAliasPage({ params }: MatchAliasProps) {
  const { id } = await params;
  redirect(`/matches/${id}`);
}
