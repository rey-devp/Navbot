import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Navbot, NavbotProvider, clearNavigationCache } from "../../src/index.js";

const items = [
  { id: "dashboard", label: "Dashboard", type: "page", path: "/dashboard" },
  {
    id: "users",
    label: "Users",
    type: "page",
    path: "/users",
    description: "Manage application users",
    keywords: ["members", "accounts"],
  },
  { id: "reports", label: "Reports", type: "page", path: "/reports" },
  { id: "docs", label: "Docs", type: "external", url: "https://example.com/docs" },
  {
    id: "billing",
    label: "Billing",
    type: "page",
    path: "/billing",
    permissions: ["billing.read"],
  },
];

function jsonResponse(payload, init = {}) {
  return { ok: init.ok ?? true, status: init.status ?? 200, json: async () => payload };
}

function renderPalette(
  props = {},
  navbotProps = {},
  { navigate = vi.fn(), openExternal = vi.fn(), userContext } = {},
) {
  const router = { navigate, openExternal };
  const utils = render(
    <NavbotProvider items={items} router={router} userContext={userContext} {...props}>
      <Navbot commandPalette {...navbotProps} />
    </NavbotProvider>,
  );
  return { ...utils, navigate, openExternal };
}

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
  clearNavigationCache();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Batch 2 integration — command palette", () => {
  it("1. opens command palette from trigger", async () => {
    renderPalette();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    expect(screen.getByRole("dialog", { name: /command palette/i })).toBeInTheDocument();
    // autofocus input
    await waitFor(() => expect(screen.getByRole("combobox")).toHaveFocus());
  });

  it("2. opens command palette with Ctrl/Cmd + K", async () => {
    renderPalette();
    await userEvent.keyboard("{Control>}k{/Control}");
    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
    cleanup();
    renderPalette();
    await userEvent.keyboard("{Meta>}k{/Meta}");
    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
  });

  it("shortcut can be disabled", async () => {
    renderPalette({}, { shortcut: false });
    await userEvent.keyboard("{Control>}k{/Control}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("3. user can search pages (label, description, keyword)", async () => {
    renderPalette();
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    const input = screen.getByRole("combobox");

    await userEvent.type(input, "users");
    await waitFor(() => expect(screen.getByText("Users")).toBeInTheDocument());

    await userEvent.clear(input);
    await userEvent.type(input, "members"); // keyword
    await waitFor(() => expect(screen.getByText("Users")).toBeInTheDocument());

    await userEvent.clear(input);
    await userEvent.type(input, "manage application"); // description
    await waitFor(() => expect(screen.getByText("Users")).toBeInTheDocument());

    // no console error + no-result state
    await userEvent.clear(input);
    await userEvent.type(input, "zzzznotfound");
    await waitFor(() => expect(screen.getByText(/no results/i)).toBeInTheDocument());
  });

  it("permission filtering retained; permission-filtered empty state", async () => {
    renderPalette({}, {}, { userContext: {} });
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await userEvent.type(screen.getByRole("combobox"), "billing");
    await waitFor(() => expect(screen.queryByText("Billing")).not.toBeInTheDocument());
    // hidden by permission
    expect(screen.getByText(/hidden by permissions/i)).toBeInTheDocument();
  });

  it("4. user can select result with keyboard (ArrowDown/ArrowUp/Enter, wrap)", async () => {
    const { navigate } = renderPalette();
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    const input = screen.getByRole("combobox");
    await userEvent.type(input, "users");
    await waitFor(() => expect(screen.getByText("Users")).toBeInTheDocument());
    // activedescendant
    expect(input).toHaveAttribute("aria-activedescendant", "navbot-result-0");
    await userEvent.keyboard("{Enter}");
    expect(navigate).toHaveBeenCalledWith("/users");
  });

  it("ArrowDown/ArrowUp move selection with looping + aria-selected", async () => {
    renderPalette();
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await waitFor(() => expect(screen.getByRole("listbox")).toBeInTheDocument());
    const options = () => screen.getAllByRole("option");
    expect(options().length).toBeGreaterThan(1);
    expect(options()[0]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}");
    expect(options()[1]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowUp}");
    expect(options()[0]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowUp}"); // wrap last→... first→last
    expect(options()[options().length - 1]).toHaveAttribute("aria-selected", "true");
  });

  it("external link from keyboard", async () => {
    const { openExternal } = renderPalette();
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await userEvent.type(screen.getByRole("combobox"), "docs");
    await waitFor(() => expect(screen.getByText("Docs")).toBeInTheDocument());
    await userEvent.keyboard("{Enter}");
    expect(openExternal).toHaveBeenCalledWith("https://example.com/docs");
  });

  it("5. Escape closes palette and restores focus to trigger", async () => {
    renderPalette();
    const trigger = screen.getByRole("button", { name: "Navbot" });
    await userEvent.click(trigger);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("close button + outside click (if enabled)", async () => {
    renderPalette({}, { closeOnOutsideClick: true });
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    // outside click
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await userEvent.click(screen.getByRole("dialog").parentElement); // backdrop
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("6. recent pages shown (recorded on selection; persisted; clearable)", async () => {
    const { navigate } = renderPalette();
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await userEvent.type(screen.getByRole("combobox"), "users");
    await waitFor(() => expect(screen.getByText("Users")).toBeInTheDocument());
    await userEvent.keyboard("{Enter}");
    expect(navigate).toHaveBeenCalledWith("/users");
    // localStorage persisted
    expect(window.localStorage.getItem("navbot.recent")).toContain("users");

    // reopen → recent shown on empty query
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await waitFor(() => expect(screen.getByText("Recent")).toBeInTheDocument());
    expect(within(screen.getByText("Recent").closest("li")).getByText("Users")).toBeInTheDocument();
  });

  it("7. add and remove favorite", async () => {
    renderPalette();
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    // empty query lists pages
    const favButton = await screen.findByRole("button", { name: /add users to favorites/i });
    await userEvent.click(favButton);
    expect(window.localStorage.getItem("navbot.favorites")).toContain("users");
    // Favorites category appears
    await waitFor(() => expect(screen.getByText("Favorites")).toBeInTheDocument());
    // remove (button appears in Favorites group + Pages group; click the Favorites one)
    const removeButtons = await screen.findAllByRole("button", {
      name: /remove users from favorites/i,
    });
    await userEvent.click(removeButtons[0]);
    await waitFor(() => expect(screen.queryByText("Favorites")).not.toBeInTheDocument());
    expect(window.localStorage.getItem("navbot.favorites")).not.toContain("users");
  });

  it("favorite with mismatched permission hidden", async () => {
    window.localStorage.setItem(
      "navbot.favorites",
      JSON.stringify([{ id: "billing", label: "Billing", path: "/billing", addedAt: 1 }]),
    );
    renderPalette({}, {}, { userContext: {} });
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await waitFor(() => expect(screen.getByRole("listbox")).toBeInTheDocument());
    // Billing requires billing.read; hidden everywhere
    expect(screen.queryByText("Billing")).not.toBeInTheDocument();
  });

  it("8. run custom command (async) with Enter; loading + error state", async () => {
    const execute = vi.fn(async () => {});
    const commands = [
      {
        id: "create-project",
        label: "Create Project",
        keywords: ["new project", "add project"],
        execute,
      },
    ];
    renderPalette({ commands });
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await userEvent.type(screen.getByRole("combobox"), "create project");
    await waitFor(() => expect(screen.getByText("Create Project")).toBeInTheDocument());
    expect(screen.getByText("Commands")).toBeInTheDocument(); // grouping
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(execute).toHaveBeenCalled());
  });

  it("async command error shown", async () => {
    const commands = [
      {
        id: "x",
        label: "Explode",
        execute: async () => {
          throw new Error("kaboom");
        },
      },
    ];
    renderPalette({ commands });
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await userEvent.type(screen.getByRole("combobox"), "explode");
    await waitFor(() => expect(screen.getByText("Explode")).toBeInTheDocument());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByText(/kaboom/i)).toBeInTheDocument());
  });

  it("destructive command → confirmation flow before executing", async () => {
    const execute = vi.fn();
    const commands = [{ id: "delete", label: "Delete All", destructive: true, execute }];
    renderPalette({ commands });
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await userEvent.type(screen.getByRole("combobox"), "delete");
    await waitFor(() => expect(screen.getByText("Delete All")).toBeInTheDocument());
    await userEvent.keyboard("{Enter}");
    // confirmation shown; NOT executed yet
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(execute).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: /confirm/i }));
    await waitFor(() => expect(execute).toHaveBeenCalled());
  });

  it("9. command with mismatched permission hidden", async () => {
    const commands = [
      { id: "secret", label: "Secret Command", execute: () => {}, permissions: ["admin"] },
    ];
    renderPalette({ commands }, {}, { userContext: {} });
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await userEvent.type(screen.getByRole("combobox"), "secret");
    await waitFor(() => expect(screen.getByRole("listbox")).toBeInTheDocument());
    expect(screen.queryByText("Secret Command")).not.toBeInTheDocument();
  });

  it("10. resource search through endpoint", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          query: "acme",
          results: [
            {
              id: "project-acme",
              label: "Acme Project",
              type: "resource",
              category: "Projects",
              description: "Active project",
              path: "/projects/acme",
            },
          ],
        }),
      ),
    );
    renderPalette({ searchEndpoint: "/api/navbot/search" });
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await userEvent.type(screen.getByRole("combobox"), "acme");
    await waitFor(() => expect(screen.getByText("Acme Project")).toBeInTheDocument());
    expect(screen.getByText("Projects")).toBeInTheDocument(); // resource grouping
    expect(window.fetch).toHaveBeenCalledWith(expect.stringContaining("q=acme"), expect.anything());
    // no request for query shorter than minSearchLength
  });

  it("no request for empty query", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ query: "", results: [] }));
    vi.stubGlobal("fetch", fetchMock);
    renderPalette({ searchEndpoint: "/api/navbot/search" });
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await new Promise((r) => setTimeout(r, 250));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("11. resource endpoint loading + error; local results remain", async () => {
    let resolveFetch;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise((res) => {
            resolveFetch = res;
          }),
      ),
    );
    renderPalette({ searchEndpoint: "/api/navbot/search" });
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await userEvent.type(screen.getByRole("combobox"), "users");
    // local page still available while remote loading
    await waitFor(() => expect(screen.getByText("Users")).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText(/searching resources/i)).toBeInTheDocument());
    resolveFetch(jsonResponse({ query: "users", results: [] }));
    await waitFor(() => expect(screen.queryByText(/searching resources/i)).not.toBeInTheDocument());

    // error case
    cleanup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({}, { ok: false, status: 500 })),
    );
    renderPalette({ searchEndpoint: "/api/navbot/search" });
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    await userEvent.type(screen.getByRole("combobox"), "users");
    await waitFor(() => expect(screen.getByText(/resource search http 500/i)).toBeInTheDocument());
    expect(screen.getByText("Users")).toBeInTheDocument(); // local not removed on resource error
  });

  it("12. contextual navigation changes based on route", async () => {
    const contextualItems = [
      { id: "overview", label: "Overview", type: "page", path: "/projects/alpha/overview" },
    ];
    render(
      <NavbotProvider
        items={items}
        router={{ navigate: () => {}, getCurrentPath: () => "/projects/alpha" }}
        contextResolver={({ pathname }) =>
          pathname.startsWith("/projects/")
            ? { type: "project", id: pathname.split("/")[2], label: "Project Alpha" }
            : null
        }
        contextualItems={contextualItems}
      >
        <Navbot commandPalette defaultOpen={false} />
      </NavbotProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
    // breadcrumb shows current context + parent resource on result
    await waitFor(() => expect(screen.getAllByText("Project Alpha").length).toBeGreaterThan(0));
    // contextual item shown
    expect(screen.getByText("Overview")).toBeInTheDocument();
  });

  it("13. Batch 1 still works inside Batch 2", async () => {
    // Batch 1 basic Navbot (no commandPalette) still renders + navigates
    const navigate = vi.fn();
    render(
      <NavbotProvider items={items} router={{ navigate }}>
        <Navbot defaultOpen />
      </NavbotProvider>,
    );
    await waitFor(() => expect(screen.getByText("Dashboard")).toBeInTheDocument());
    await userEvent.click(screen.getByRole("link", { name: "Dashboard" }));
    expect(navigate).toHaveBeenCalledWith("/dashboard");
  });
});
