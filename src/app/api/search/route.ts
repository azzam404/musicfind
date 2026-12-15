import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { UpstreamError } from "@/lib/http";
import { logError } from "@/lib/log";
import { searchTracks } from "@/lib/sources/deezer";

const querySchema = z.string().trim().min(2).max(100);

export type SongOption = {
  id: number;
  title: string;
  artist: string;
  artworkUrl?: string;
};

/** Song search for the seed picker. Returns only what the picker displays. */
export async function GET(request: NextRequest) {
  const parsed = querySchema.safeParse(request.nextUrl.searchParams.get("q") ?? "");
  if (!parsed.success) {
    return NextResponse.json({ error: "Type at least 2 characters to search." }, { status: 400 });
  }

  try {
    const tracks = await searchTracks(parsed.data, 8);
    const options: SongOption[] = tracks.map((track) => ({
      id: track.deezerId,
      title: track.title,
      artist: track.artist,
      artworkUrl: track.artworkUrl,
    }));
    return NextResponse.json({ options });
  } catch (error) {
    logError(error, { route: "/api/search" });
    const status = error instanceof UpstreamError ? 502 : 500;
    return NextResponse.json({ error: "Song search isn't responding. Try again in a moment." }, { status });
  }
}
