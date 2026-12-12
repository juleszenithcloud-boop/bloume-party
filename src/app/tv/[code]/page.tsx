import { TvScreen } from "@/components/tv/TvScreen";

export default async function Page({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ ecran?: string }> }) {
  const { code } = await params;
  // ?ecran : affichage seul, sans boutons. ?ecran=1 (recopie depuis l'app) active aussi le son d'office ;
  // une télé reliée par code (?ecran=tv) garde le bouton, les navigateurs exigeant un clic.
  const { ecran } = await searchParams;
  return <TvScreen code={code.toUpperCase()} display={ecran !== undefined} autoSound={ecran === "1"} />;
}
