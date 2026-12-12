import { TvScreen } from "@/components/tv/TvScreen";

export default async function Page({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ ecran?: string }> }) {
  const { code } = await params;
  // ?ecran=1 : affichage seul (AirPlay depuis l'app), sans boutons et avec le son activé d'office.
  const { ecran } = await searchParams;
  return <TvScreen code={code.toUpperCase()} display={ecran === "1"} />;
}
