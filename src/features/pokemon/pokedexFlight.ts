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
let active: { target: HTMLElement; arrival: () => void } | null = null;
/**
 * Volo FLIP di 320 ms indipendente dal doppio montaggio di React: il cleanup
 * dell'effetto stacca solo il callback, non cancella il clone già in volo.
 */
export function finishPokedexFlight(target: HTMLElement, onArrival: () => void): () => void {
  if (active) {
    const flight = active;
    flight.arrival = onArrival;
    if (flight.target !== target) {
      flight.target.style.visibility = "";
      flight.target = target;
      target.style.visibility = "hidden";
    }
    return () => {
      if (active === flight) flight.arrival = () => {};
    };
  }
  const sprite = flying;
  if (!sprite) {
    onArrival();
    return () => {};
  }
  const from = sprite.getBoundingClientRect(),
    to = target.getBoundingClientRect();
  target.style.visibility = "hidden";
  const flight = { target, arrival: onArrival };
  active = flight;
  const animation = sprite.animate(
    [
      { transform: "translate(0, 0) scale(1)" },
      {
        transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})`,
      },
    ],
    { duration: 320, easing: "linear", fill: "forwards" },
  );
  const land = () => {
    if (active !== flight) return;
    active = null;
    flight.target.style.visibility = "";
    if (flying === sprite) cancelPokedexFlight();
    else sprite.remove();
    flight.arrival();
  };
  void animation.finished.then(land, land);
  return () => {
    if (active === flight) flight.arrival = () => {};
  };
}
