import { Navbot, NavbotProvider } from "navbot";

const items = [
  { id: "dashboard", label: "Dashboard", type: "page", path: "/dashboard" },
  { id: "users", label: "Users", type: "page", path: "/users" },
  { id: "reports", label: "Reports", type: "page", path: "/reports" },
  { id: "docs", label: "Docs", type: "external", url: "https://example.com/docs" },
  {
    id: "settings",
    label: "Settings",
    type: "group",
    children: [
      { id: "profile", label: "Profile", type: "page", path: "/settings/profile" },
      {
        id: "billing",
        label: "Billing",
        type: "page",
        path: "/billing",
        permissions: ["billing.read"],
      },
    ],
  },
];

const commands = [
  {
    id: "create-project",
    label: "Create Project",
    keywords: ["new project"],
    execute: ({ router }) => router.navigate("/projects/new"),
  },
];

const router = {
  navigate: (path) => console.log("[navbot] navigate →", path),
  getCurrentPath: () => window.location.pathname,
  openExternal: (url) => window.open(url, "_blank", "noopener noreferrer"),
};

export default function App() {
  return (
    <NavbotProvider items={items} commands={commands} router={router}>
      <div style={{ padding: "2rem", fontFamily: "system-ui, sans-serif" }}>
        <h1 style={{ marginBottom: "1rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Navbot — Neo-Brutalism
        </h1>
        <p>
          Tekan <b>Ctrl/Cmd + K</b> untuk membuka command palette.
        </p>
        <Navbot commandPalette shortcut="mod+k" />
        <main>{/* konten dashboard */}</main>
      </div>
    </NavbotProvider>
  );
}
