import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Navbot, NavbotProvider, NavbotButton, NavbotFormField, NavbotInput } from "navbot";
import "navbot/styles.css";

const schema = z.object({
  name: z.string().min(1, "Project name is required"),
  description: z.string().max(500).optional(),
});

const items = [{ id: "dashboard", label: "Dashboard", type: "page", path: "/dashboard" }];

const router = {
  navigate: (path) => console.log("[navbot] navigate →", path),
  getCurrentPath: () => window.location.pathname,
};

function CreateProjectForm() {
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: "", description: "" },
  });

  const onSubmit = (data) => {
    console.log("submitted", data);
    alert("Project created: " + data.name);
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} style={{ maxWidth: "32rem", margin: "1rem auto" }}>
      <NavbotFormField
        control={form.control}
        name="name"
        label="Project name"
        required
        error={form.formState.errors.name?.message}
      >
        <NavbotInput {...form.register("name")} placeholder="e.g. Acme" />
      </NavbotFormField>

      <NavbotFormField
        control={form.control}
        name="description"
        label="Description"
        error={form.formState.errors.description?.message}
      >
        <NavbotInput {...form.register("description")} placeholder="Optional description" />
      </NavbotFormField>

      <NavbotButton
        type="submit"
        loading={form.formState.isSubmitting}
        style={{ marginTop: "1rem" }}
      >
        Create Project
      </NavbotButton>
    </form>
  );
}

export default function App() {
  return (
    <NavbotProvider items={items} router={router}>
      <div style={{ padding: "2rem", fontFamily: "system-ui, sans-serif" }}>
        <h1 style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Navbot — Forms (React Hook Form + Zod)
        </h1>
        <CreateProjectForm />
        <div style={{ marginTop: "2rem" }}>
          <Navbot commandPalette shortcut="mod+k" />
        </div>
      </div>
    </NavbotProvider>
  );
}
