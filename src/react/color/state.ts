import { createContext, useContext, useRef, useState, type RefObject } from "react";
import { useControllable } from "../internal/controllable.js";
import { useFormReset } from "../internal/reset.js";
import { formatHex, hsvToRgb, parseColor, rgbToHsv, type HSVA } from "./color.js";

// Shared by the colour controls: the value is hex text, the state HSV, so the hue and saturation stay put through grey
// and black (where a hex value can't carry them) while the area, the sliders and the fields are being moved. Inside a
// ColorPicker every part uses the picker's one state, so a hue turned while the colour is black still shows in the area.

export const DEFAULT_COLOR = "#336791";
export const toHex = (c: HSVA) => formatHex(hsvToRgb(c));

/** The HSV for `hex`, keeping `prev`'s hue where the colour has none (grey) and its saturation where black. */
export function hsvFrom(hex: string, prev?: HSVA): HSVA {
  const rgb = parseColor(hex);
  if (!rgb) return prev ?? rgbToHsv(parseColor(DEFAULT_COLOR)!);
  const c = rgbToHsv(rgb);
  if (prev && (c.s === 0 || c.v === 0)) c.h = prev.h;
  if (prev && c.v === 0) c.s = prev.s;
  return c;
}

export interface ColorState {
  /** The value as given (hex text; "" only where a control allows none). */
  hex: string;
  hsva: HSVA;
  /** The latest HSV, ahead of the render that shows it (two moves can land before one render). */
  live: RefObject<HSVA>;
  /** Moves to a new HSV. Reports the hex when it changed; the HSV is kept either way (a hue turned while black). */
  set: (c: HSVA) => string;
  /** Sets a hex value directly (a typed or picked colour). */
  setHex: (hex: string) => void;
  /** The last hex sent, before React re-renders: what a commit reports. */
  sent: RefObject<string>;
  /** A gesture ended (pointer released, a key step, a typed or picked colour): reports the value. */
  commit: () => void;
  /** Inside a ColorPicker: the first control in the panel takes the focus as it opens. */
  inPicker?: boolean;
}

/** The ColorPicker around a part, if any. */
export const ColorContext = createContext<ColorState | null>(null);

/**
 * A colour value (controlled or not) with the HSV state behind it. A form reset that owns `root` puts back the value it
 * mounted with (a controlled one's through `onValueChange`).
 */
export function useColorState(
  value: string | undefined, defaultValue: string | undefined, onValueChange: ((hex: string) => void) | undefined, root: RefObject<Element | null>,
  { fallback = DEFAULT_COLOR, onCommit }: { fallback?: string; onCommit?: (hex: string) => void } = {},
): ColorState {
  const [hex, setHexState] = useControllable(value, defaultValue ?? fallback, onValueChange);
  const [initial] = useState(() => value ?? defaultValue ?? fallback);
  const [hsva, setHsva] = useState(() => hsvFrom(hex));
  const sent = useRef(hex);
  sent.current = hex;
  const live = useRef(hsva);
  live.current = hsva;
  // A value from outside (or refused by a controlled parent): the HSV follows it, keeping the hue it can't carry.
  const parsed = hex ? parseColor(hex) : null;
  if (parsed && toHex(hsva) !== formatHex(parsed)) {
    const next = hsvFrom(hex, hsva);
    live.current = next;
    setHsva(next);
  }
  const setHex = (h: string) => {
    if (h === sent.current) return;
    sent.current = h;
    setHexState(h);
  };
  useFormReset(root, () => {
    if (initial) setHsva((live.current = hsvFrom(initial, live.current)));
    setHex(initial);
  });
  return {
    hex,
    hsva,
    live,
    sent,
    setHex: (h) => {
      if (h) setHsva((live.current = hsvFrom(h, live.current)));
      setHex(h);
    },
    set: (c) => {
      live.current = c;
      setHsva(c);
      const h = toHex(c);
      setHex(h);
      return h;
    },
    commit: () => onCommit?.(sent.current),
  };
}

const NOWHERE: RefObject<Element | null> = { current: null };

/** A part's colour: the ColorPicker's around it, else its own (with its own value props and form reset). */
export function usePartColor(
  value: string | undefined, defaultValue: string | undefined, onValueChange: ((hex: string) => void) | undefined, onValueCommit: ((hex: string) => void) | undefined,
  root: RefObject<Element | null>, fallback?: string,
): ColorState {
  const shared = useContext(ColorContext);
  const own = useColorState(value, defaultValue, onValueChange, shared ? NOWHERE : root, { fallback, onCommit: onValueCommit });
  return shared ?? own;
}
