import type { VideoInfo } from "./rooms/music";
import { RoomError } from "./rooms/types";

const ID = /^[A-Za-z0-9_-]{11}$/;

/** Extrait l'identifiant d'un lien YouTube, ou null si ce n'en est pas un. */
export function parseVideoId(input: string): string | null {
  let url: URL;
  try {
    const text = input.trim();
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, "");
  let id: string | null | undefined = null;
  if (host === "youtu.be") id = url.pathname.split("/")[1];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const [, first, second] = url.pathname.split("/");
    if (first === "watch") id = url.searchParams.get("v");
    else if (first === "shorts" || first === "embed" || first === "live") id = second;
  }
  return id && ID.test(id) ? id : null;
}

/** Titre et miniature via oEmbed (sans clé API). Seul l'identifiant validé est envoyé. */
export async function fetchVideoInfo(videoId: string): Promise<VideoInfo> {
  const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`);
  let response: Response;
  try {
    response = await fetch(`https://www.youtube.com/oembed?format=json&url=${watch}`, {
      signal: AbortSignal.timeout(6000),
    });
  } catch {
    throw new RoomError("YouTube ne répond pas. Réessaie.");
  }
  if (response.status === 401 || response.status === 403) {
    throw new RoomError("Cette vidéo ne peut pas être lue ici (privée ou intégration bloquée).");
  }
  if (!response.ok) throw new RoomError("Vidéo introuvable.");
  const data = (await response.json().catch(() => null)) as { title?: unknown } | null;
  if (typeof data?.title !== "string") throw new RoomError("Vidéo introuvable.");
  return { videoId, title: data.title.slice(0, 150), thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` };
}
