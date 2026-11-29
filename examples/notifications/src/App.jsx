import { Toaster, toast } from "sonner";
import {
  Navbot,
  NavbotProvider,
  NavbotButton,
  createSonnerNotificationAdapter,
  useNavbotNotification,
} from "navbot";
import "navbot/styles.css";

const items = [{ id: "dashboard", label: "Dashboard", type: "page", path: "/dashboard" }];

const notificationAdapter = createSonnerNotificationAdapter(toast);

const router = {
  navigate: (path) => console.log("[navbot] navigate →", path),
  getCurrentPath: () => window.location.pathname,
};

function NotifyDemo() {
  const { success, error } = useNavbotNotification();

  return (
    <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1rem", flexWrap: "wrap" }}>
      <NavbotButton variant="primary" onClick={() => success("Disimpan")}>
        Success
      </NavbotButton>
      <NavbotButton variant="danger" onClick={() => error("Terjadi kesalahan")}>
        Error
      </NavbotButton>
      <NavbotButton variant="outline" onClick={() => toast.warning("Perhatian")}>
        Warning (direct)
      </NavbotButton>
    </div>
  );
}

export default function App() {
  return (
    <NavbotProvider items={items} notificationAdapter={notificationAdapter} router={router}>
      <div style={{ padding: "2rem", fontFamily: "system-ui, sans-serif" }}>
        <h1 style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Navbot — Notifications (Sonner adapter)
        </h1>
        <Toaster />
        <NotifyDemo />
        <Navbot commandPalette shortcut="mod+k" />
      </div>
    </NavbotProvider>
  );
}
