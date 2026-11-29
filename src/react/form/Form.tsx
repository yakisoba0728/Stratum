import { createContext, type ComponentProps } from "react";

/** Errors by control `name` (a server's answer): one message, or several shown together. Empty values are no error. */
export type ValidationErrors = Record<string, string | readonly string[] | null | undefined>;

/**
 * Errors for the Fields inside, by the `name` of each Field's control (or the Field's own `name`). `Form` provides it;
 * provide it yourself around another form element (a router's `<Form>`). Undefined outside both.
 */
export const FormValidationContext = createContext<ValidationErrors | undefined>(undefined);

const NONE: ValidationErrors = Object.freeze({});

export interface FormProps extends ComponentProps<"form"> {
  /**
   * Errors to show (a server's answer to the last submit), by control name. Each shows in its Field the way a native
   * constraint error does after a submit: under the box, announced, the box shaken once, and the first one focused. The
   * control is invalid (`setCustomValidity`) until its value changes; the same errors arriving again after another
   * submit show again.
   */
  validationErrors?: ValidationErrors;
}

/** A `<form>` that hands `validationErrors` to its Fields (and works with React 19 form actions: `action={fn}`). */
export function Form({ validationErrors, ...rest }: FormProps) {
  return (
    <FormValidationContext value={validationErrors ?? NONE}>
      <form {...rest} />
    </FormValidationContext>
  );
}
