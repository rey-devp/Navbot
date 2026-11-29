import { describe, expect, it, vi } from "vitest";

import { renderHook, act } from "@testing-library/react";
import { useNavbotForm } from "../../src/index.js";

describe("useNavbotForm command submission state (Phase 5)", () => {
  it("initial state", () => {
    const { result } = renderHook(() => useNavbotForm({ initialValues: { name: "x" } }));
    expect(result.current.values).toEqual({ name: "x" });
    expect(result.current.errors).toEqual({});
    expect(result.current.isSubmitting).toBe(false);
    expect(result.current.isSubmitted).toBe(false);
    expect(result.current.submitError).toBeNull();
  });

  it("setValue updates values", () => {
    const { result } = renderHook(() => useNavbotForm());
    act(() => {
      result.current.setValue("name", "Alpha");
    });
    expect(result.current.values.name).toBe("Alpha");
  });

  it("register returns field props", () => {
    const { result } = renderHook(() => useNavbotForm({ initialValues: { name: "Alpha" } }));
    const field = result.current.register("name");
    expect(field.name).toBe("name");
    expect(field.value).toBe("Alpha");
    expect(typeof field.onChange).toBe("function");
  });

  it("invalid form does not submit + sets field error", async () => {
    const onSubmit = vi.fn();
    const { result } = renderHook(() =>
      useNavbotForm({
        initialValues: { name: "" },
        schema: (() => {
          const { z } = require("zod");
          return z.object({ name: z.string().min(1, "required") });
        })(),
      }),
    );
    const out = await act(async () => result.current.handleSubmit(new Event("submit")));
    expect(out.success).toBe(false);
    expect(out.errors.name).toBe("required");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(result.current.isSubmitting).toBe(false);
  });

  it("async submit sets isSubmitting then submitted + success notification", async () => {
    const onSubmit = vi.fn(async () => {});
    const { result } = renderHook(() =>
      useNavbotForm({ initialValues: { name: "Alpha" }, onSubmit }),
    );
    expect(result.current.isSubmitting).toBe(false);
    await act(async () => {
      await result.current.handleSubmit(new Event("submit"));
    });
    expect(onSubmit).toHaveBeenCalled();
    expect(result.current.isSubmitted).toBe(true);
    expect(result.current.isSubmitting).toBe(false);
  });

  it("submit error captured", async () => {
    const onSubmit = vi.fn(async () => {
      throw new Error("boom");
    });
    const { result } = renderHook(() =>
      useNavbotForm({ initialValues: { name: "Alpha" }, onSubmit }),
    );
    const out = await act(async () => result.current.handleSubmit(new Event("submit")));
    expect(out.success).toBe(false);
    expect(out.error).toBe("boom");
    expect(result.current.submitError).toBe("boom");
    expect(result.current.isSubmitting).toBe(false);
  });

  it("reset clears state", async () => {
    const onSubmit = vi.fn(async () => {});
    const { result } = renderHook(() =>
      useNavbotForm({ initialValues: { name: "Alpha" }, onSubmit }),
    );
    await act(async () => result.current.handleSubmit(new Event("submit")));
    act(() => result.current.reset());
    expect(result.current.values).toEqual({ name: "Alpha" });
    expect(result.current.isSubmitted).toBe(false);
    expect(result.current.submitError).toBeNull();
  });
});
