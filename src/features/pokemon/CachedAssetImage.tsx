import { useEffect, useRef, useState } from "react";
import { PKMN_CACHE_NAME } from "./pokemonInstaller";

/**
 * Le icone vivono nella Cache API. Nel pubblicato le intercetta il service worker;
 * nell'anteprima (dove il worker resta spento) leggiamo direttamente la stessa cache.
 */
export function CachedAssetImage({
  src,
  alt,
  className = "",
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const [nearViewport, setNearViewport] = useState(false);
  const [resolved, setResolved] = useState<string | null>(null);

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

    async function resolveAsset() {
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
  }, [nearViewport, src]);

  return (
    <span ref={host} className={`inline-flex items-center justify-center ${className}`}>
      {resolved ? <img src={resolved} alt={alt} loading="lazy" decoding="async" draggable={false} className="h-full w-full object-contain [image-rendering:pixelated]" /> : null}
    </span>
  );
}
