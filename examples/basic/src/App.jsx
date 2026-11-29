import { Navbot, NavbotProvider, createRouterAdapter } from "navbot";

const navigationItems = [
  { id: "dashboard", label: "Dashboard", type: "page", path: "/dashboard" },
  {
    id: "settings",
    label: "Settings",
    type: "group",
    children: [
      { id: "profile-settings", label: "Profile", type: "page", path: "/settings/profile" },
      {
        id: "billing",
        label: "Billing",
        type: "page",
        path: "/billing",
        permissions: ["billing.read"],
      },
    ],
  },
  { id: "docs", label: "Docs", type: "external", url: "https://example.com/docs" },
];

// Contoh router adapter sederhana (tanpa React Router).
// Untuk React Router gunakan createReactRouterAdapter(useNavigate()).
const router = createRouterAdapter({
  navigate: (path) => {
    console.log("[navbot example] navigate →", path);
  },
});

export default function App() {
  return (
    <NavbotProvider
      items={navigationItems}
      router={router}
      userContext={{ userId: "u1", permissions: ["billing.read"], featureFlags: [] }}
    >
      <div style={{ padding: "2rem", fontFamily: "system-ui, sans-serif" }}>
        <h1>Navbot — contoh basic</h1>
        <p>Lokal navigation + nested group + permission + external link.</p>
        <Navbot defaultOpen theme="light" />
        <main>{/* konten dashboard */}</main>
      </div>
    </NavbotProvider>
  );
}
