import { useEffect, useRef, useState } from "react";
import { PKMN_CACHE_NAME, PKMN_MODULE_EVENT } from "./pokemonInstaller";

/** Shared promises also deduplicate simultaneous first-frame extraction. */
export const stillCache = new Map<string, Promise<string | null>>();

/**
 * Le icone vivono nella Cache API. Nel pubblicato le intercetta il service worker;
 * nell'anteprima (dove il worker resta spento) leggiamo direttamente la stessa cache.
 */
export function CachedAssetImage({
  src,
  alt,
  className = "",
  still = false,
}: {
  src: string;
  alt: string;
  className?: string;
  /** Mostra solo il primo frame (sprite statico). */
  still?: boolean;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const [nearViewport, setNearViewport] = useState(false);
  const [assetRevision, setAssetRevision] = useState(0);
  const [resolved, setResolved] = useState<string | null>(null);

  useEffect(() => {
    const clear = () => {
      stillCache.clear();
      setResolved(null);
      setAssetRevision((revision) => revision + 1);
    };
    window.addEventListener(PKMN_MODULE_EVENT, clear);
    return () => window.removeEventListener(PKMN_MODULE_EVENT, clear);
  }, []);

  useEffect(() => {
    const element = host.current;
    if (!element || nearViewport) return;
    if (!("IntersectionObserver" in window)) {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [nearViewport]);

  useEffect(() => {
    if (!nearViewport) return;
    let current = true;
    let objectUrl: string | null = null;

    async function firstFrame(blob: Blob): Promise<string | null> {
      try {
        // createImageBitmap decodifica sempre il primo frame delle immagini animate.
        const bitmap = await createImageBitmap(blob);
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
        bitmap.close();
        return canvas.toDataURL("image/png");
      } catch {
        return null;
      }
    }

    async function resolveAsset() {
      if (still) {
        try {
          let pending = stillCache.get(src);
          if (!pending) {
            pending = (async () => {
              const cache =
                typeof caches === "undefined"
                  ? null
                  : await caches.open(PKMN_CACHE_NAME).catch(() => null);
              const response = (await cache?.match(src)) ?? (await fetch(src));
              return response.ok ? firstFrame(await response.blob()) : null;
            })().catch(() => null);
            stillCache.set(src, pending);
          }
          const frame = await pending;
          if (!frame) stillCache.delete(src);
          if (frame) {
            if (current) setResolved(frame);
            return;
          }
        } catch {
          // Ripiega sull'immagine normale.
        }
      }
      try {
        const cache = await caches.open(PKMN_CACHE_NAME);
        const cached = await cache.match(src);
        if (cached) {
          objectUrl = URL.createObjectURL(await cached.blob());
          if (current) setResolved(objectUrl);
          else URL.revokeObjectURL(objectUrl);
          return;
        }
      } catch {
        // Cache API assente o non leggibile: prova il normale percorso di rete.
      }
      if (current) setResolved(src);
    }

    void resolveAsset();
    return () => {
      current = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [nearViewport, src, still, assetRevision]);

  return (
    <span ref={host} className={`inline-flex items-center justify-center ${className}`}>
      {resolved ? (
        <img
          src={resolved}
          alt={alt}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="h-full w-full object-contain [image-rendering:pixelated]"
        />
      ) : null}
    </span>
  );
}
