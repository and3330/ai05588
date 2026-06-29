import { useState } from "react";
import { Play } from "lucide-react";

interface DeferredVimeoProps {
  videoId: string;
  title?: string;
  /** Vimeo thumbnail URL. If omitted, a dark gradient placeholder is shown. */
  posterUrl?: string;
}

/**
 * Lightweight click-to-play facade for Vimeo. The heavy player iframe is only
 * mounted after the user taps play, so first paint (especially on mobile) does
 * not have to download and run the full Vimeo player.
 */
export function DeferredVimeo({ videoId, title = "影片介紹", posterUrl }: DeferredVimeoProps) {
  const [active, setActive] = useState(false);

  return (
    <div style={{ padding: "177.78% 0 0 0", position: "relative" }}>
      {active ? (
        <iframe
          src={`https://player.vimeo.com/video/${videoId}?badge=0&autopause=0&playsinline=1&dnt=1&autoplay=1`}
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write"
          allowFullScreen
          style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
          title={title}
        />
      ) : (
        <button
          type="button"
          onClick={() => setActive(true)}
          aria-label={`播放${title}`}
          style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
          className="group flex items-center justify-center bg-black overflow-hidden"
        >
          {posterUrl ? (
            <img
              src={posterUrl}
              alt={title}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-primary/30 via-black to-accent/30" />
          )}
          <span className="relative z-10 flex items-center justify-center w-16 h-16 rounded-full bg-white/95 shadow-2xl shadow-black/40 group-hover:scale-110 transition-transform">
            <Play className="w-7 h-7 text-primary translate-x-0.5" fill="currentColor" />
          </span>
        </button>
      )}
    </div>
  );
}
