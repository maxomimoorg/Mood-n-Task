import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MoodModule } from "@/components/happitune/MoodModule";

afterEach(cleanup);

describe("limite del diario", () => {
  it("salva tutti i 999 caratteri consentiti", () => {
    const onNote = vi.fn();
    render(<MoodModule moods={[]} moodNote="" onAdd={vi.fn()} onRemove={vi.fn()} onNote={onNote} />);
    fireEvent.click(screen.getByRole("button", { name: /Scrivi com'è andata/ }));
    const input = screen.getByRole("textbox", { name: "Diario di oggi" });
    const note = "a".repeat(999);
    fireEvent.change(input, { target: { value: note } });
    fireEvent.blur(input);
    expect(onNote).toHaveBeenLastCalledWith(note);
  });

  it("non salva il millesimo carattere", () => {
    const onNote = vi.fn();
    render(<MoodModule moods={[]} moodNote="" onAdd={vi.fn()} onRemove={vi.fn()} onNote={onNote} />);
    fireEvent.click(screen.getByRole("button", { name: /Scrivi com'è andata/ }));
    const input = screen.getByRole("textbox", { name: "Diario di oggi" });
    fireEvent.change(input, { target: { value: "b".repeat(1000) } });
    fireEvent.blur(input);
    expect(onNote).toHaveBeenLastCalledWith("b".repeat(999));
  });
});