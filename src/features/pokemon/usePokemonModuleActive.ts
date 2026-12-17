import { useEffect, useState } from "react";
import {
  isPokemonModuleFlagged,
  PKMN_MODULE_EVENT,
} from "./pokemonInstaller";

/** Stato sincrono del modulo: il flag viene scritto solo dopo un'installazione completa. */
export function usePokemonModuleActive(): boolean {
  const [active, setActive] = useState(isPokemonModuleFlagged);

  useEffect(() => {
    const update = () => setActive(isPokemonModuleFlagged());
    window.addEventListener(PKMN_MODULE_EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(PKMN_MODULE_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);

  return active;
}
