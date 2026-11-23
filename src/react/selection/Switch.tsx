import { ChoiceRow, type ChoiceProps } from "./Choice.js";

export interface SwitchProps extends ChoiceProps {
  size?: "md" | "sm";
  /** Which side of the switch the label sits on. "start" puts it first (a settings row). */
  labelPosition?: "start" | "end";
  onCheckedChange?: (checked: boolean) => void;
}

/** A native checkbox with role="switch": the knob slides on a soft spring and stretches toward its travel while pressed. */
export function Switch({ size = "md", labelPosition = "end", onCheckedChange, onChange, ...props }: SwitchProps) {
  return (
    <ChoiceRow
      {...props}
      kind="switch"
      type="checkbox"
      role="switch"
      rowClass={size === "sm" ? "switch-sm" : undefined}
      rowAttrs={{ "data-label-position": labelPosition }}
      onChange={(e) => {
        onChange?.(e);
        onCheckedChange?.(e.target.checked);
      }}
      visual={<span className="switch-track" aria-hidden><span className="switch-knob" /></span>}
    />
  );
}
