import { createContext, useContext, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";

/** Destinazioni interne all'app, usate sia nella sessione normale che in quella condivisa. */
export type NavTarget =
  | { view: "oggi" }
  | { view: "calendario" }
  | { view: "grafici" }
  | { view: "giorno"; day: string };

type Session = {
  /** Sessione di sola visualizzazione (link condiviso): nessuna modifica consentita. */
  readOnly: boolean;
  /** Navigazione interna alla sessione condivisa; assente nella sessione normale. */
  go?: (target: NavTarget) => void;
};

const SessionContext = createContext<Session>({ readOnly: false });

export function SessionProvider({ value, children }: { value: Session; children: ReactNode }) {
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  return useContext(SessionContext);
}

export function NavAction({
  target,
  label,
  className,
  children,
}: {
  target: NavTarget;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const { go } = useSession();
  if (go) {
    return (
      <button type="button" aria-label={label} className={className} onClick={() => go(target)}>
        {children}
      </button>
    );
  }
  if (target.view === "giorno") {
    return (
      <Link to="/giorno/$day" params={{ day: target.day }} aria-label={label} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <Link to={`/${target.view}`} aria-label={label} className={className}>
      {children}
    </Link>
  );
}
