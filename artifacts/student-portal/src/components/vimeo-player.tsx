import React from "react";

interface VimeoPlayerProps {
  url: string;
}

function extractVimeoId(url: string): string | null {
  const patterns = [
    /vimeo\.com\/(\d+)/,
    /vimeo\.com\/video\/(\d+)/,
    /player\.vimeo\.com\/video\/(\d+)/,
    /vimeo\.com\/channels\/[\w]+\/(\d+)/,
    /vimeo\.com\/groups\/[\w]+\/videos\/(\d+)/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match?.[1]) return match[1];
  }

  return null;
}

export function VimeoPlayer({ url }: VimeoPlayerProps) {
  const videoId = extractVimeoId(url);

  if (!videoId) return null;

  return (
    <div className="w-full rounded-2xl overflow-hidden shadow-2xl shadow-black/10 bg-black">
      <div className="relative w-full" style={{ paddingBottom: "56.25%" }}>
        <iframe
          src={`https://player.vimeo.com/video/${videoId}?badge=0&autopause=0&player_id=0&app_id=58479`}
          className="absolute inset-0 w-full h-full"
          frameBorder="0"
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
          title="課程影片"
        />
      </div>
    </div>
  );
}
