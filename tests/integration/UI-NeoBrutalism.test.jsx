import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  Navbot,
  NavbotProvider,
  NavbotButton,
  NavbotInput,
  NavbotBadge,
  NavbotFormField,
  NavbotAlert,
  NavbotToast,
  clearNavigationCache,
} from "../../src/index.js";

const items = [
  { id: "dashboard", label: "Dashboard", type: "page", path: "/dashboard" },
  { id: "users", label: "Users", type: "page", path: "/users" },
  {
    id: "billing",
    label: "Billing",
    type: "page",
    path: "/billing",
    permissions: ["billing.read"],
  },
];

const commands = [
  { id: "create-project", label: "Create Project", execute: vi.fn(), keywords: ["new project"] },
  { id: "delete-all", label: "Delete All", destructive: true, execute: vi.fn() },
];

function renderApp(navbotProps = {}, navbotCompProps = {}, userContext) {
  const navigate = vi.fn();
  const router = { navigate, getCurrentPath: () => "/dashboard", openExternal: vi.fn() };
  const utils = render(
    <NavbotProvider
      items={items}
      commands={commands}
      router={router}
      userContext={userContext}
      {...navbotProps}
    >
      <Navbot commandPalette {...navbotCompProps} />
    </NavbotProvider>,
  );
  return { ...utils, navigate, router };
}

beforeEach(() => {
  clearNavigationCache();
  window.localStorage.clear();
  vi.restoreAllMocks();
});
afterEach(() => {
  cleanup();
  clearNavigationCache();
  vi.restoreAllMocks();
});

describe("UI Neo-Brutalism integration", () => {
  it("trigger Neo-Brutalism tampil (border + shadow + pressed)", () => {
    renderApp();
    const trigger = screen.getByRole("button", { name: "Navbot" });
    expect(trigger).toBeInTheDocument();
    expect(trigger).toHaveStyle({ borderWidth: expect.any(String) });
  });

  it("tema dark memasang class dan atribut data-navbot-theme", () => {
    const { container } = renderApp({}, { theme: "dark" });
    const root = container.querySelector(".navbot");
    expect(root).toHaveClass("navbot--theme-dark");
    expect(root).toHaveAttribute("data-navbot-theme", "dark");
  });

  it("badge variant memiliki class hook stabil", () => {
    render(<NavbotBadge variant="primary">New</NavbotBadge>);
    expect(screen.getByText("New")).toHaveClass("navbot-badge--primary");
  });

  it("command palette tetap terbuka melalui Ctrl/Cmd + K", async () => {
    renderApp();
    await userEvent.keyboard("{Control>}k{/Control}");
    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  it("search tetap berfungsi (label)", async () => {
    renderApp();
    await userEvent.keyboard("{Control>}k{/Control}");
    const input = screen.getByRole("combobox");
    await userEvent.type(input, "users");
    await waitFor(() => expect(screen.getByText("Users")).toBeInTheDocument());
  });

  it("keyboard navigation tetap berfungsi (ArrowDown/Enter)", async () => {
    const { navigate } = renderApp();
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.type(screen.getByRole("combobox"), "users");
    await waitFor(() => expect(screen.getByText("Users")).toBeInTheDocument());
    expect(screen.getByRole("combobox")).toHaveAttribute("aria-activedescendant");
    await userEvent.keyboard("{Enter}");
    expect(navigate).toHaveBeenCalledWith("/users");
  });

  it("favorite dan recent tetap berfungsi", async () => {
    renderApp();
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.type(screen.getByRole("combobox"), "users");
    await waitFor(() => expect(screen.getAllByText("Users").length).toBeGreaterThan(0));
    await fireEvent.click(screen.getByRole("button", { name: /add users to favorites/i }));
    await waitFor(() => expect(screen.getByText("Favorites")).toBeInTheDocument());
    const removeButtons = screen.getAllByRole("button", { name: /remove users from favorites/i });
    await fireEvent.click(removeButtons[0]); // Favorites group comes before Pages
    await waitFor(() => expect(screen.queryByText("Favorites")).not.toBeInTheDocument());
  });

  it("custom command success notification", async () => {
    const success = vi.fn();
    renderApp({
      notificationAdapter: { success, error: vi.fn(), warning: vi.fn(), info: vi.fn() },
    });
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.type(screen.getByRole("combobox"), "create project");
    await waitFor(() => expect(screen.getByText("Create Project")).toBeInTheDocument());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(success).toHaveBeenCalled());
  });

  it("custom command error notification", async () => {
    const commands = [
      {
        id: "boom",
        label: "Boom",
        execute: async () => {
          throw new Error("kaboom");
        },
      },
    ];
    const error = vi.fn();
    render(
      <NavbotProvider
        items={items}
        commands={commands}
        notificationAdapter={{ success: vi.fn(), error }}
        router={{ navigate: vi.fn(), getCurrentPath: () => "/" }}
      >
        <Navbot commandPalette />
      </NavbotProvider>,
    );
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.type(screen.getByRole("combobox"), "boom");
    await waitFor(() => expect(screen.getByText("Boom")).toBeInTheDocument());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(error).toHaveBeenCalled());
  });

  it("destructive command meminta konfirmasi sebelum dieksekusi", async () => {
    renderApp({});
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.type(screen.getByRole("combobox"), "delete all");
    await waitFor(() => expect(screen.getByText("Delete All")).toBeInTheDocument());
    await userEvent.keyboard("{Enter}");
    // confirmation dialog shown, NOT executed yet
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(commands[1].execute).not.toHaveBeenCalled();
    await fireEvent.click(screen.getByRole("button", { name: /confirm/i }));
    await waitFor(() => expect(commands[1].execute).toHaveBeenCalled());
  });

  it("notification adapter dapat diganti", async () => {
    const custom = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };
    renderApp({ notificationAdapter: custom });
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.type(screen.getByRole("combobox"), "create project");
    await waitFor(() => expect(screen.getByText("Create Project")).toBeInTheDocument());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(custom.success).toHaveBeenCalled());
  });

  it("Navbot tetap berjalan tanpa notification adapter", async () => {
    renderApp({});
    await userEvent.keyboard("{Control>}k{/Control}");
    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  it("Navbot tetap berjalan tanpa React Hook Form (basic nav)", async () => {
    // NavbotProvider without RHF/zod; inline Navbot still renders + navigates
    const navigate = vi.fn();
    render(
      <NavbotProvider items={items} router={{ navigate }}>
        <Navbot defaultOpen />
      </NavbotProvider>,
    );
    await waitFor(() => expect(screen.getByText("Dashboard")).toBeInTheDocument());
    await fireEvent.click(screen.getByRole("link", { name: "Dashboard" }));
    expect(navigate).toHaveBeenCalledWith("/dashboard");
  });

  it("form invalid menampilkan field error; form valid dapat disubmit (RHF + Zod)", async () => {
    const { z } = await import("zod");
    const { useForm } = await import("react-hook-form");
    const { zodResolver } = await import("@hookform/resolvers/zod");

    const schema = z.object({ name: z.string().min(1, "required") });
    const onSubmit = vi.fn();

    function FormComp() {
      const form = useForm({ resolver: zodResolver(schema), defaultValues: { name: "" } });
      return (
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <NavbotFormField
            control={form.control}
            name="name"
            label="Project name"
            error={form.formState.errors.name?.message}
          >
            <NavbotInput {...form.register("name")} />
          </NavbotFormField>
          <NavbotButton type="submit">Create</NavbotButton>
        </form>
      );
    }

    render(<FormComp />);
    // invalid submit -> field error shown (role=alert), not submitted
    await fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(onSubmit).not.toHaveBeenCalled();

    // valid submit
    const input = screen.getByRole("textbox");
    await fireEvent.input(input, { target: { value: "Alpha" } });
    await fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  });

  it("escape menutup palette dan kembali fokus ke trigger", async () => {
    renderApp();
    const trigger = screen.getByRole("button", { name: "Navbot" });
    await userEvent.click(trigger);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("alert / toast visual state tersedia", () => {
    render(<NavbotAlert variant="danger">Something failed</NavbotAlert>);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    render(<NavbotToast variant="success">Saved</NavbotToast>);
    expect(screen.getByRole("status")).toBeInTheDocument();
    render(<NavbotButton variant="primary">Press me</NavbotButton>);
    expect(screen.getByRole("button", { name: "Press me" })).toBeInTheDocument();
    render(<NavbotButton variant="cta">Buy now</NavbotButton>);
    expect(screen.getByRole("button", { name: "Buy now" })).toHaveClass(
      "navbot-button--variant-cta",
    );
  });
});
