import { createContext } from "react";

/** What a ButtonGroup hands its buttons: defaults a button's own props override. */
export interface ButtonGroupContextValue {
  size?: "md" | "sm";
  variant?: "primary" | "secondary" | "transparent" | "danger";
  disabled?: boolean;
}

// Its own module, so Button can read it without importing ButtonGroup (which would import Button back).
export const ButtonGroupContext = createContext<ButtonGroupContextValue | null>(null);
