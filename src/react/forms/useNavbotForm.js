/**
 * Batch-2-UI Phase 5 — headless form hook `useNavbotForm`.
 * Form state is NOT stored in core navigation engine. React Hook Form NOT required.
 * Async submission + `isSubmitting`; field error; reset; no sensitive localStorage.
 * Optional `schema` (Zod) + `validate`. For React Hook Form, use RHF `useForm`
 * + `zodResolver` + `NavbotFormField` instead — see docs.
 * @module react/forms/useNavbotForm
 */
import { useCallback, useState } from "react";
import { validateFormSchema } from "./navbot-form-schema.js";
import { useNavbotNotification } from "../notifications/useNavbotNotification.js";

/**
 * @param {Object} args
 * @param {Record<string, any>} [args.initialValues]
 * @param {(values: Record<string, any>) => (Record<string,string>|Promise<Record<string,string>>|void)} [args.validate]
 * @param {import("zod").ZodTypeAny} [args.schema] optional Zod schema
 * @param {(values: Record<string, any>) => void|Promise<void>} [args.onSubmit]
 */
export function useNavbotForm(args = {}) {
  const { initialValues = {}, validate, schema, onSubmit } = args;
  const { notify } = useNavbotNotification();
  const [values, setValues] = useState({ ...initialValues });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const setValue = useCallback((name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
  }, []);

  const register = useCallback(
    (name) => ({
      name,
      value: values[name] ?? "",
      onChange: (event) => setValue(name, event?.target ? event.target.value : event),
      onBlur: () => {},
      "aria-invalid": errors[name] ? true : undefined,
    }),
    [values, errors, setValue],
  );

  const reset = useCallback(() => {
    setValues({ ...initialValues });
    setErrors({});
    setIsSubmitted(false);
    setSubmitError(null);
    setIsSubmitting(false);
  }, [initialValues]);

  const runValidation = useCallback(
    async (vals) => {
      /** @type {Record<string,string>} */
      let nextErrors = {};
      if (schema) {
        const r = validateFormSchema(schema, vals);
        nextErrors = { ...nextErrors, ...r.errors };
      }
      if (typeof validate === "function") {
        const custom = await validate(vals);
        if (custom) nextErrors = { ...nextErrors, ...custom };
      }
      return nextErrors;
    },
    [schema, validate],
  );

  /** @param {React.FormEvent} [event] */
  const handleSubmit = useCallback(
    async (event) => {
      event?.preventDefault?.();
      setSubmitError(null);
      const nextErrors = await runValidation(values);
      setErrors(nextErrors);
      if (Object.keys(nextErrors).length > 0) return { success: false, errors: nextErrors }; // invalid doesn't submit
      setIsSubmitting(true);
      try {
        await onSubmit?.(values); // async submission
        setIsSubmitted(true);
        notify?.success?.("Form submitted");
        return { success: true };
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        setSubmitError(message);
        notify?.error?.(`Form error: ${message}`); // error notification; field error still shown near field
        return { success: false, error: message };
      } finally {
        setIsSubmitting(false);
      }
    },
    [values, runValidation, onSubmit, notify],
  );

  return {
    values,
    errors,
    isSubmitting,
    isSubmitted,
    submitError,
    register,
    setValue,
    setValues,
    setErrors,
    reset,
    handleSubmit,
  };
}
