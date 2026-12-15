import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlaylistView } from "@/components/playlist-view";
import { logError } from "@/lib/log";
import { getSharedPlaylist } from "@/server/stored-playlist";

export const metadata: Metadata = {
  title: "A musicfind playlist",
};

export default async function SharedPlaylistPage({ params }: PageProps<"/p/[id]">) {
  const { id } = await params;
  let playlist;
  try {
    playlist = await getSharedPlaylist(id);
  } catch (error) {
    logError(error, { route: "/p/[id]", id });
    throw error;
  }
  if (!playlist) notFound();
  return <PlaylistView playlist={playlist} shareId={id} />;
}
