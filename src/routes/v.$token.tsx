import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { readSnapshot } from "@/lib/happitune/share.functions";
import { setReadOnlySnapshot, type LocalDb } from "@/lib/happitune/store";
import { SessionProvider, type NavTarget } from "@/lib/happitune/session";
import { DayView } from "@/components/happitune/DayView";
import { CalendarView } from "@/components/happitune/CalendarView";
import { ChartsView } from "@/components/happitune/ChartsView";
import { todayKey } from "@/lib/happitune/mood";
import { useOnline } from "@/hooks/use-online";

export const Route = createFileRoute("/v/$token")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Dati condivisi — Mood & Task" },
      { name: "description", content: "Vista di sola lettura di abitudini e umore condivisi." },
      { property: "og:title", content: "Dati condivisi — Mood & Task" },
      {
        property: "og:description",
        content: "Vista di sola lettura di abitudini e umore condivisi.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SharedSession,
});

function SharedSession() {
  const { token } = Route.useParams();
  const read = readSnapshot;
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<"loading" | "ok" | "unavailable" | "error">("loading");
  const [target, setTarget] = useState<NavTarget>({ view: "oggi" });
  const online = useOnline();

  useEffect(() => {
    let cancelled = false;
    void read({ data: { token } })
      .then((result) => {
        if (cancelled) return;
        if (result.status !== "ok" || !result.payload) {
          setStatus("unavailable");
          return;
        }
        setReadOnlySnapshot(result.payload as LocalDb);
        void queryClient.invalidateQueries();
        setStatus("ok");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
      setReadOnlySnapshot(null);
      void queryClient.invalidateQueries();
    };
  }, [token, read, queryClient]);

  if (!online && status !== "ok") {
    return (
      <Message text="I dati condivisi richiedono una connessione a internet: riprova quando sei online." />
    );
  }
  if (status === "loading") {
    return <Message text="Caricamento dei dati condivisi…" />;
  }
  if (status === "unavailable") {
    return <Message text="Questo link non è più attivo: la condivisione è stata revocata o è scaduta." />;
  }
  if (status === "error") {
    return <Message text="Non riesco a caricare i dati condivisi. Serve una connessione a internet." />;
  }

  return (
    <SessionProvider value={{ readOnly: true, go: setTarget }}>
      <div className="border-b border-border bg-card px-4 py-2 text-center text-xs text-muted-foreground">
        Sola visualizzazione — dati condivisi
      </div>
      {target.view === "calendario" ? (
        <CalendarView />
      ) : target.view === "grafici" ? (
        <ChartsView />
      ) : target.view === "giorno" ? (
        <DayView day={target.day} editing />
      ) : (
        <DayView day={todayKey()} />
      )}
    </SessionProvider>
  );
}

function Message({ text }: { text: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 text-center">
      <p className="max-w-sm text-muted-foreground">{text}</p>
    </main>
  );
}
