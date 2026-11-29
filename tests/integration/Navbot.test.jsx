import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Navbot, NavbotProvider, clearNavigationCache, useNavbot } from "../../src/index.js";

const localItems = [
  { id: "dashboard", label: "Dashboard", type: "page", path: "/dashboard" },
  { id: "docs", label: "Docs", type: "external", url: "https://example.com/docs" },
  {
    id: "settings",
    label: "Settings",
    type: "group",
    children: [{ id: "profile", label: "Profile", type: "page", path: "/settings/profile" }],
  },
];

function jsonResponse(payload, init = {}) {
  return { ok: init.ok ?? true, status: init.status ?? 200, json: async () => payload };
}

/** Renders provider + Navbot and opens the panel. */
async function renderNavbot(props = {}, navbotProps = {}) {
  const utils = render(
    <NavbotProvider {...props}>
      <Navbot {...navbotProps} />
    </NavbotProvider>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Navbot" }));
  return utils;
}

afterEach(() => {
  cleanup();
  clearNavigationCache();
  vi.restoreAllMocks();
});

describe("Scenario 1: developer mounts local navigation", () => {
  it("renders local items inside a root-layout provider without console errors", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    await renderNavbot({ items: localItems });

    expect(screen.getByRole("navigation", { name: "Navigation" })).toBeInTheDocument();
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Settings")).toBeInTheDocument();
    expect(screen.getByText("Profile")).toBeInTheDocument(); // nested group
    expect(screen.getByText("Docs")).toBeInTheDocument();

    // no console errors in normal scenario
    await waitFor(() => expect(screen.getByText("Dashboard")).toBeVisible());
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("renders inside a root layout wrapping children", () => {
    render(
      <NavbotProvider items={localItems}>
        <div data-testid="layout">
          <Navbot />
          <main>content</main>
        </div>
      </NavbotProvider>,
    );
    expect(screen.getByTestId("layout")).toBeInTheDocument();
    expect(screen.getByText("content")).toBeInTheDocument();
  });

  it("supports class name + theme styling hooks", async () => {
    const { container } = await renderNavbot(
      { items: localItems },
      { className: "my-nav", theme: "dark" },
    );
    const root = container.querySelector(".navbot");
    expect(root).toHaveClass("my-nav");
    expect(root).toHaveAttribute("data-navbot-theme", "dark");
    expect(container.querySelector(".navbot__list")).toBeInTheDocument();
  });
});

describe("Scenario 2: user selects a page item", () => {
  it("internal click calls router.navigate (no page refresh with SPA adapter)", async () => {
    const navigate = vi.fn();
    await renderNavbot({ items: localItems, router: { navigate } });
    await userEvent.click(screen.getByRole("link", { name: "Dashboard" }));
    expect(navigate).toHaveBeenCalledWith("/dashboard");
  });

  it("nested page calls router.navigate", async () => {
    const navigate = vi.fn();
    await renderNavbot({ items: localItems, router: { navigate } });
    await userEvent.click(screen.getByRole("link", { name: "Profile" }));
    expect(navigate).toHaveBeenCalledWith("/settings/profile");
  });

  it("nested group can be collapsed", async () => {
    await renderNavbot({ items: localItems });
    expect(screen.getByText("Profile")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.queryByText("Profile")).not.toBeInTheDocument();
  });
});

describe("Scenario 3: user selects external link", () => {
  it("external link opens via router.openExternal with safe attributes", async () => {
    const navigate = vi.fn();
    const openExternal = vi.fn();
    await renderNavbot({ items: localItems, router: { navigate, openExternal } });

    const link = screen.getByRole("link", { name: "Docs" });
    expect(link).toHaveAttribute("href", "https://example.com/docs");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");

    await userEvent.click(link);
    expect(openExternal).toHaveBeenCalledWith("https://example.com/docs");
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe("Scenario 4: remote endpoint succeeds", () => {
  it("renders remote navigation; loading then ready", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        version: 1,
        items: [{ id: "remote", label: "Remote Page", type: "page", path: "/remote" }],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <NavbotProvider endpoint="/api/navbot/navigation" items={localItems}>
        <Navbot defaultOpen />
      </NavbotProvider>,
    );

    // loading state visible first
    expect(screen.getByText(/loading navigation/i)).toBeInTheDocument();

    await waitFor(() => expect(screen.getByText("Remote Page")).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/navbot/navigation",
      expect.objectContaining({ method: "GET" }),
    );
    vi.unstubAllGlobals();
  });

  it("endpoint + items together: remote success wins", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          version: 1,
          items: [{ id: "r", label: "Remote", type: "page", path: "/r" }],
        }),
      ),
    );
    render(
      <NavbotProvider endpoint="/api/nav" items={localItems}>
        <Navbot defaultOpen />
      </NavbotProvider>,
    );
    await waitFor(() => expect(screen.getByText("Remote")).toBeInTheDocument());
    expect(screen.queryByText("Dashboard")).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});

describe("Scenario 5: remote endpoint fails and fallback is used", () => {
  it("renders fallbackItems + surfaces error; never crashes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );
    const onError = vi.fn();

    render(
      <NavbotProvider
        endpoint="/api/navbot/navigation"
        fallbackItems={[{ id: "fb", label: "Fallback Page", type: "page", path: "/fb" }]}
        onError={onError}
      >
        <Navbot defaultOpen />
      </NavbotProvider>,
    );

    await waitFor(() => expect(screen.getByText("Fallback Page")).toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(onError).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("invalid remote response → fallback + error, no crash", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ version: 1, items: [{ bad: true }] })),
    );
    render(
      <NavbotProvider endpoint="/api/nav" items={localItems}>
        <Navbot defaultOpen />
      </NavbotProvider>,
    );
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("no fallback → empty configuration + handleable error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("down");
      }),
    );
    render(
      <NavbotProvider endpoint="/api/nav">
        <Navbot defaultOpen />
      </NavbotProvider>,
    );
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});

describe("Scenario 6: permission filtering hides items", () => {
  const permissionItems = [
    { id: "dashboard", label: "Dashboard", type: "page", path: "/dashboard" },
    {
      id: "billing",
      label: "Billing",
      type: "page",
      path: "/billing",
      permissions: ["billing.read"],
    },
    {
      id: "admin",
      label: "Admin",
      type: "group",
      children: [
        {
          id: "users",
          label: "Users",
          type: "page",
          path: "/admin/users",
          permissions: ["admin.users"],
        },
      ],
    },
  ];

  it("item without permission visible; matching permission visible; non-matching hidden", async () => {
    await renderNavbot({ items: permissionItems, userContext: { permissions: ["billing.read"] } });
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Billing")).toBeInTheDocument();
    expect(screen.queryByText("Users")).not.toBeInTheDocument();
    expect(screen.queryByText("Admin")).not.toBeInTheDocument(); // empty group hidden
  });

  it("no user context → only un-permissioned items", async () => {
    await renderNavbot({ items: permissionItems });
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.queryByText("Billing")).not.toBeInTheDocument();
  });

  it("feature flag filtering", async () => {
    const flagged = [
      { id: "beta", label: "Beta", type: "page", path: "/beta", featureFlag: "beta" },
    ];
    await renderNavbot({ items: flagged, userContext: { featureFlags: ["beta"] } });
    expect(screen.getByText("Beta")).toBeInTheDocument();
  });

  it("disabled items are filtered out", async () => {
    await renderNavbot({
      items: [{ id: "x", label: "Hidden", type: "page", path: "/x", disabled: true }],
    });
    expect(screen.queryByText("Hidden")).not.toBeInTheDocument();
  });
});

describe("Scenario 7: provider and hook work together", () => {
  function HookConsumer() {
    const { items, loading, error, router, userContext, schemaVersion } = useNavbot();
    return (
      <div>
        <span data-testid="count">{items.length}</span>
        <span data-testid="loading">{String(loading)}</span>
        <span data-testid="error">{error ? error.message : "none"}</span>
        <span data-testid="schema">{schemaVersion}</span>
        <span data-testid="router">{typeof router.navigate}</span>
        <span data-testid="user">{userContext.userId ?? "anon"}</span>
        <button onClick={() => router.navigate(items[0]?.path ?? "/")}>go</button>
      </div>
    );
  }

  it("exposes items, loading, error, router, userContext from context", async () => {
    const navigate = vi.fn();
    render(
      <NavbotProvider items={localItems} router={{ navigate }} userContext={{ userId: "u1" }}>
        <HookConsumer />
      </NavbotProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("count")).toHaveTextContent("3"));
    expect(screen.getByTestId("loading")).toHaveTextContent("false");
    expect(screen.getByTestId("error")).toHaveTextContent("none");
    expect(screen.getByTestId("schema")).toHaveTextContent("1");
    expect(screen.getByTestId("router")).toHaveTextContent("function");
    expect(screen.getByTestId("user")).toHaveTextContent("u1");

    await userEvent.click(screen.getByRole("button", { name: "go" }));
    expect(navigate).toHaveBeenCalled();
  });

  it("useNavbot outside provider throws informative error", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<HookConsumer />)).toThrow(/useNavbot.*NavbotProvider/);
    spy.mockRestore();
  });
});

describe("loading, error and empty states", () => {
  it("empty navigation renders empty state", async () => {
    await renderNavbot({ items: [] });
    expect(screen.getByText(/no navigation items/i)).toBeInTheDocument();
  });

  it("loading callbacks fire on transitions", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ version: 1, items: [] })),
    );
    const onLoadingChange = vi.fn();
    render(
      <NavbotProvider endpoint="/api/nav" onLoadingChange={onLoadingChange}>
        <Navbot defaultOpen />
      </NavbotProvider>,
    );
    await waitFor(() => expect(onLoadingChange).toHaveBeenCalledWith(true));
    await waitFor(() => expect(onLoadingChange).toHaveBeenCalledWith(false));
    vi.unstubAllGlobals();
  });
});
