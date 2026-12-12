import { PlayScreen } from "@/components/play/PlayScreen";

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <PlayScreen code={code.toUpperCase()} />;
}
