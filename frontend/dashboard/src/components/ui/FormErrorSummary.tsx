import { AlertCircle } from "lucide-react";

export interface FormFieldError {
  fieldId?: string;
  label?: string;
  message: string;
}

interface FieldErrorProps {
  id: string;
  message?: string | null;
}

export function FieldError({ id, message }: FieldErrorProps) {
  if (!message) return null;
  return (
    <p className="field-error" id={id} role="alert">
      <AlertCircle size={12} aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

interface FormErrorSummaryProps {
  errors: FormFieldError[];
  title?: string;
}

/** Form-level error summary for long forms with jump-to-field links. */
export function FormErrorSummary({ errors, title = "Please fix the following before saving" }: FormErrorSummaryProps) {
  if (errors.length === 0) return null;
  const focusField = (fieldId?: string) => {
    if (!fieldId) return;
    const node = document.getElementById(fieldId) as HTMLElement | null;
    node?.focus();
    node?.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  return (
    <div className="form-error-summary" role="alert" tabIndex={-1}>
      <span className="form-error-summary-title">
        <AlertCircle size={14} aria-hidden="true" />
        {title}
      </span>
      <ul>
        {errors.map((error, index) => (
          <li key={`${error.fieldId ?? "error"}-${index}`}>
            {error.fieldId ? (
              <button
                type="button"
                className="form-error-link"
                onClick={() => focusField(error.fieldId)}
              >
                {error.label ? `${error.label}: ` : ""}
                {error.message}
              </button>
            ) : (
              <span>{error.message}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
