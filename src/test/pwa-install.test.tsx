import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InstallPrompt, INSTALL_DISMISSED_KEY } from "@/components/happitune/InstallPrompt";

function available(outcome: "accepted" | "dismissed" = "accepted") {
  const event = new Event("beforeinstallprompt", { cancelable: true });
  const prompt = vi.fn().mockResolvedValue(undefined);
  Object.assign(event, { prompt, userChoice: Promise.resolve({ outcome }) });
  act(() => { window.dispatchEvent(event); });
  return { event, prompt };
}
beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
describe("installazione PWA nativa", () => {
  it("mostra l’avviso solo quando il browser offre l’installazione e invoca prompt nativo", async () => {
    render(<InstallPrompt />);
    expect(screen.queryByRole("button", { name: "Installa app" })).toBeNull();
    const { event, prompt } = available();
    expect(event.defaultPrevented).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Installa app" }));
    await waitFor(() => expect(prompt).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Installa app" })).toBeNull());
  });
  it("ricorda la chiusura e non ripropone l’avviso", () => {
    const view = render(<InstallPrompt />);
    available();
    fireEvent.click(screen.getByRole("button", { name: "Non mostrare più l’avviso di installazione" }));
    expect(localStorage.getItem(INSTALL_DISMISSED_KEY)).toBe("1");
    view.unmount();
    render(<InstallPrompt />);
    available();
    expect(screen.queryByRole("button", { name: "Installa app" })).toBeNull();
  });
  it("non propone l’installazione in standalone", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
    render(<InstallPrompt />);
    available();
    expect(screen.queryByRole("button", { name: "Installa app" })).toBeNull();
  });
  it("anche il rifiuto del prompt nativo viene memorizzato", async () => {
    render(<InstallPrompt />);
    available("dismissed");
    fireEvent.click(screen.getByRole("button", { name: "Installa app" }));
    await waitFor(() => expect(localStorage.getItem(INSTALL_DISMISSED_KEY)).toBe("1"));
  });
});
