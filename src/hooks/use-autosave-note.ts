import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Bozza di una nota con salvataggio automatico (debounce).
 * Salva dopo `delay` ms di inattività, e comunque subito quando la pagina viene
 * nascosta/chiusa o il componente si smonta: niente testo perso se l'evento blur non scatta.
 */
export function useAutosaveNote(
  saved: string,
  onSave: (value: string) => void,
  { delay = 500, disabled = false }: { delay?: number; disabled?: boolean } = {},
) {
  const [draft, setDraftState] = useState(saved);
  const draftRef = useRef(saved);
  const savedRef = useRef(saved);
  const onSaveRef = useRef(onSave);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  onSaveRef.current = onSave;

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (disabled) return;
    if (draftRef.current !== savedRef.current) {
      savedRef.current = draftRef.current;
      onSaveRef.current(draftRef.current);
    }
  }, [disabled]);

  // Allinea la bozza al valore salvato solo se non ci sono modifiche in sospeso.
  useEffect(() => {
    const pending = draftRef.current !== savedRef.current;
    savedRef.current = saved;
    if (!pending) {
      draftRef.current = saved;
      setDraftState(saved);
    }
  }, [saved]);

  const setDraft = useCallback(
    (value: string) => {
      draftRef.current = value;
      setDraftState(value);
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, delay);
    },
    [delay, flush],
  );

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  return { draft, setDraft, flush };
}
