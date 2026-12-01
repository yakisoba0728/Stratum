import { createContext, useContext, useEffect, useId, useState, type ComponentProps, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useFormReset } from "../internal/reset.js";
import { ChoiceRow, hasContent, useControllable, useGroupText, useShake, type ChoiceProps } from "./Choice.js";

interface RadioContext { name: string; value: string | undefined; select: (value: string) => void; required?: boolean; shake: () => void }
const Group = createContext<RadioContext | null>(null);

export interface RadioGroupProps extends Omit<ComponentProps<"fieldset">, "defaultValue" | "onChange"> {
  label?: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  /** Shared by the radios and submitted with the form. Omitted, a generated one groups them and is left out of the form data. */
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  required?: boolean;
  /** Layout only: native arrow keys move the choice in both directions either way, skipping disabled radios. */
  orientation?: "vertical" | "horizontal";
}

/** A fieldset of native radios: Tab enters at the checked one, arrow keys move the choice and skip disabled ones. */
export function RadioGroup({
  label, description, error, name, value: valueProp, defaultValue, onValueChange, required, orientation = "vertical", className, children, ...rest
}: RadioGroupProps) {
  const auto = useId();
  const [value, setValue] = useControllable<string | undefined>(valueProp, defaultValue, onValueChange as (v: string | undefined) => void);
  const [initial] = useState(() => valueProp ?? defaultValue);
  const text = useGroupText(label, description, error);
  const [root, shake] = useShake<HTMLFieldSetElement>(hasContent(error));
  // A form reset checks the radio that was checked at mount (React doesn't keep `checked` in the attribute); the value
  // follows (a controlled group asks for it through onValueChange). Back to nothing chosen, it reports "". The redraw
  // puts the checked radio back on the value when a controlled owner keeps its own.
  const [, redraw] = useState(0);
  useFormReset(root, () => {
    if ((value ?? "") === (initial ?? "")) return;
    setValue(initial ?? "");
    redraw((n) => n + 1);
  });
  // The generated name only makes the radios one native group (arrow keys, one checked); the form data doesn't get it.
  useEffect(() => {
    const form = name ? null : root.current?.form;
    if (!form) return;
    const drop = (e: Event) => (e as FormDataEvent).formData.delete(auto);
    form.addEventListener("formdata", drop);
    return () => form.removeEventListener("formdata", drop);
  });
  return (
    <fieldset
      ref={root}
      role="radiogroup"
      className={cx("choice-group", className)}
      data-orientation={orientation}
      aria-labelledby={text.labelledBy}
      aria-describedby={text.describedBy}
      aria-invalid={hasContent(error) || undefined}
      aria-required={required || undefined}
      {...rest}
    >
      {text.legend}
      <div className="choice-items">
        <Group.Provider value={{ name: name ?? auto, value, select: setValue, required, shake }}>{children}</Group.Provider>
      </div>
      {text.footer}
    </fieldset>
  );
}

export interface RadioProps extends Omit<ChoiceProps, "value"> {
  value: string;
}

/** One option of a RadioGroup (outside one it is a plain native radio). */
export function Radio({ value, onChange, ref, ...props }: RadioProps) {
  const group = useContext(Group);
  return (
    <ChoiceRow
      {...props}
      kind="radio"
      type="radio"
      ref={ref}
      value={value}
      name={group?.name ?? props.name}
      required={group?.required ?? props.required}
      checked={group ? group.value === value : props.checked}
      onShake={group?.shake}
      onChange={(e) => {
        group?.select(value);
        onChange?.(e);
      }}
      visual={<span className="radio-ring" aria-hidden />}
    />
  );
}
