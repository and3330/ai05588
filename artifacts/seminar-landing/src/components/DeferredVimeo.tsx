import { useState } from "react";
import { Play } from "lucide-react";

interface DeferredVimeoProps {
  videoId: string;
  title?: string;
  /** Vimeo thumbnail URL. If omitted, the player retains its black background. */
  posterUrl?: string;
  aspectRatio?: "portrait" | "landscape";
}

/**
 * Lightweight click-to-play facade for Vimeo. The heavy player iframe is only
 * mounted after the user taps play, so first paint (especially on mobile) does
 * not have to download and run the full Vimeo player.
 */
export function DeferredVimeo({ videoId, title = "影片介紹", posterUrl, aspectRatio = "portrait" }: DeferredVimeoProps) {
  const [active, setActive] = useState(false);

  return (
    <div style={{ aspectRatio: aspectRatio === "landscape" ? "16 / 9" : "9 / 16", position: "relative" }}>
      {active ? (
        <iframe
          src={`https://player.vimeo.com/video/${videoId}?badge=0&autopause=0&playsinline=1&dnt=1&autoplay=1&muted=0`}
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
          {posterUrl && (
            <img
              src={posterUrl}
              alt={title}
              loading="lazy"
              decoding="async"
              className={`absolute inset-0 w-full h-full ${aspectRatio === "landscape" ? "object-contain" : "object-cover"} opacity-90 group-hover:opacity-100 transition-opacity`}
            />
          )}
          <span className="relative z-10 flex items-center justify-center w-16 h-16 rounded-full bg-white/95 shadow-2xl shadow-black/40 group-hover:scale-110 transition-transform">
            <Play className="w-7 h-7 text-primary translate-x-0.5" fill="currentColor" />
          </span>
        </button>
      )}
    </div>
  );
}
