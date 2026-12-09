export function PixelHeart({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`pkmn-heart ${filled ? "pkmn-heart-filled" : ""}`}
      shapeRendering="crispEdges"
    >
      <path
        className="pkmn-heart-outline"
        d="M2 2h4v1h4V2h4v1h1v1h1v5h-1v2h-2v2h-2v2H5v-2H3v-2H1V9H0V4h1V3h1z"
      />
      <path className="pkmn-heart-inner" d="M2 4h4v1h4V4h4v5h-2v2h-2v2H6v-2H4V9H2z" />
    </svg>
  );
}
