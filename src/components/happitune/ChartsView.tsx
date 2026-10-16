import { useState } from "react";
import { CalendarDays, Settings, X } from "lucide-react";
import { ChartsPage } from "./ChartsPage";
import { SettingsDialog } from "./SettingsDialog";
import { NavAction, useSession } from "@/lib/happitune/session";

export function ChartsView() {
  const { readOnly } = useSession();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const iconClass = "rounded-full p-2 text-muted-foreground hover:text-foreground md:p-3";

  return (
    <main className="mx-auto w-full max-w-xl px-4 md:max-w-4xl md:px-6 pb-16 pt-5">
      <header className="flex items-start justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight md:text-4xl">Grafici</h1>
        <nav className="flex items-center gap-1 pt-1">
          <NavAction target={{ view: "calendario" }} label="Calendario" className={iconClass}>
            <CalendarDays className="h-5 w-5 md:h-7 md:w-7" />
          </NavAction>
          <NavAction target={{ view: "oggi" }} label="Torna alla home" className={iconClass}>
            <X className="h-5 w-5 md:h-7 md:w-7" />
          </NavAction>
          <button
            type="button"
            aria-label="Impostazioni"
            onClick={() => setSettingsOpen(true)}
            className={iconClass}
          >
            <Settings className="h-5 w-5 md:h-7 md:w-7" />
          </button>
        </nav>
      </header>
      <div className="pt-4">
        <ChartsPage />
      </div>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} readOnly={readOnly} />
    </main>
  );
}
