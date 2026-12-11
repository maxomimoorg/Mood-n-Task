let flying: HTMLElement | null = null;
/** Mantiene lo sprite fuori dalla pagina durante il cambio, poi misura l'arrivo reale. */
export function beginPokedexFlight(source: HTMLElement): void {
  cancelPokedexFlight();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const rect = source.getBoundingClientRect();
  flying = source.cloneNode(true) as HTMLElement;
  flying.setAttribute("aria-hidden", "true");
  flying.className = "pkmn-pokedex-flight";
  Object.assign(flying.style, {
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  });
  document.body.appendChild(flying);
}
export function cancelPokedexFlight(): void {
  flying?.remove();
  flying = null;
}
export function finishPokedexFlight(target: HTMLElement, onArrival: () => void): () => void {
  const sprite = flying;
  if (!sprite) {
    onArrival();
    return () => {};
  }
  const from = sprite.getBoundingClientRect(),
    to = target.getBoundingClientRect();
  target.style.visibility = "hidden";
  const animation = sprite.animate(
    [
      { transform: "translate(0, 0) scale(1)" },
      {
        transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})`,
      },
    ],
    { duration: 320, easing: "linear", fill: "forwards" },
  );
  let cancelled = false;
  void animation.finished
    .then(() => {
      if (!cancelled) {
        target.style.visibility = "";
        cancelPokedexFlight();
        onArrival();
      }
    })
    .catch(() => {});
  return () => {
    cancelled = true;
    animation.cancel();
    target.style.visibility = "";
    cancelPokedexFlight();
  };
}
