/**
 * Neo-Brutalism + shadcn-style FormField (Phase 2 + Phase 5 + Phase 8).
 * Label + description + field error; **error associated with input**
 * (`aria-describedby`, `aria-invalid`, `role=alert`); React Hook Form `control`
 * compatible OR standalone; keyboard; no sensitive localStorage.
 * @module react/ui/NavbotFormField
 */
import { Children, cloneElement, isValidElement } from "react";
import { cn } from "../../core/navbot-variant.js";
import { NavbotLabel } from "./NavbotLabel.jsx";

/**
 * @param {Object} props
 * @param {string} [props.name]
 * @param {string} [props.label]
 * @param {string} [props.description]
 * @param {string} [props.error] field error message
 * @param {boolean} [props.required=false]
 * @param {string} [props.className]
 * @param {React.ReactNode} props.children the input control
 * @param {unknown} [props.control] React Hook Form `control` (accepted; app wires register/Controller)
 */
export function NavbotFormField({
  name,
  label,
  description,
  error,
  required = false,
  className,
  children,
  control,
  ...rest
}) {
  void control; // shadcn/RHF compatible; app wires register/Controller onto the input
  const fieldId = `navbot-field-${name ?? "field"}`;
  const inputId = name ?? fieldId;
  const descId = `${fieldId}-desc`;
  const errId = `${fieldId}-error`;
  const describedBy =
    [description ? descId : null, error ? errId : null].filter(Boolean).join(" ") || undefined;

  // associate error/description with input
  let controlNode = children;
  try {
    const child = Children.only(children);
    if (isValidElement(child)) {
      const childProps = child.props ?? {};
      controlNode = cloneElement(child, {
        id: childProps.id ?? inputId,
        "aria-invalid": error ? true : childProps["aria-invalid"],
        "aria-describedby":
          [childProps["aria-describedby"], describedBy].filter(Boolean).join(" ") || undefined,
      });
    }
  } catch {
    // not a single element; leave as-is
  }

  return (
    <div
      className={cn("navbot-form-field", error && "navbot-form-field--invalid", className)}
      {...rest}
    >
      {label ? (
        <NavbotLabel htmlFor={inputId} className="navbot-form-field__label">
          {label}
          {required ? (
            <span aria-hidden="true" className="navbot-form-field__required">
              *
            </span>
          ) : null}
        </NavbotLabel>
      ) : null}
      {controlNode}
      {description ? (
        <p id={descId} className="navbot-form-field__description">
          {description}
        </p>
      ) : null}
      {error ? (
        <p id={errId} className="navbot-form-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
