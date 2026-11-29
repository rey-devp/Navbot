import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NavbotConfirmDialog } from "../../src/index.js";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("confirmation dialog (Phase 7)", () => {
  it("shows title, message, cancel and confirm", () => {
    render(
      <NavbotConfirmDialog
        open
        onCancel={() => {}}
        onConfirm={() => {}}
        title="Delete project?"
        message="This cannot be undone."
        destructive
      />,
    );
    expect(screen.getByText("Delete project?")).toBeInTheDocument();
    expect(screen.getByText("This cannot be undone.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /confirm/i })).toBeInTheDocument();
  });

  it("memakai peran alertdialog dan class hook stabil", () => {
    const { container } = render(
      <NavbotConfirmDialog
        open
        onCancel={() => {}}
        onConfirm={() => {}}
        title="Delete project?"
        destructive
      />,
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(container.querySelector(".navbot-dialog")).toHaveClass("navbot-confirm-dialog");
  });

  it("mengembalikan fokus ke trigger setelah ditutup", async () => {
    function Demo() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          <NavbotConfirmDialog
            open={open}
            onCancel={() => setOpen(false)}
            onConfirm={() => {}}
            title="Delete project?"
          />
        </>
      );
    }
    render(<Demo />);
    const trigger = screen.getByRole("button", { name: "Open" });
    trigger.focus(); // fireEvent.click tidak memfokuskan elemen di jsdom
    await fireEvent.click(trigger);
    await waitFor(() => expect(screen.getByRole("alertdialog")).toBeInTheDocument());
    await fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("destructive action waits for confirm before executing", async () => {
    const onConfirm = vi.fn(async () => {});
    render(<NavbotConfirmDialog open onCancel={() => {}} onConfirm={onConfirm} destructive />);
    await fireEvent.click(screen.getByRole("button", { name: /confirm/i }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
  });

  it("cancel does not execute", async () => {
    const onConfirm = vi.fn(async () => {});
    const onCancel = vi.fn();
    render(<NavbotConfirmDialog open onCancel={onCancel} onConfirm={onConfirm} />);
    await fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("async command error keeps dialog open and shows error", async () => {
    const onConfirm = vi.fn(async () => {
      throw new Error("kaboom");
    });
    render(<NavbotConfirmDialog open onCancel={() => {}} onConfirm={onConfirm} />);
    await fireEvent.click(screen.getByRole("button", { name: /confirm/i }));
    await waitFor(() => expect(screen.getByText(/kaboom/i)).toBeInTheDocument());
    expect(onConfirm).toHaveBeenCalled();
  });

  it("success closes and calls onSuccess", async () => {
    const onConfirm = vi.fn(async () => {});
    const onSuccess = vi.fn();
    const onCancel = vi.fn();
    render(
      <NavbotConfirmDialog open onCancel={onCancel} onConfirm={onConfirm} onSuccess={onSuccess} />,
    );
    await fireEvent.click(screen.getByRole("button", { name: /confirm/i }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(onCancel).toHaveBeenCalled(); // closed after success
  });
});
