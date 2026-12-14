import {
  useEffect, useId, useImperativeHandle, useLayoutEffect, useReducer, useRef, useState,
  type ClipboardEvent, type ComponentProps, type CSSProperties, type DragEvent, type KeyboardEvent, type ReactNode, type Ref,
} from "react";
import { Button, IconButton } from "../button/Button.js";
import { Field, shake, useFieldContext, useFieldControl } from "../form/Field.js";
import { Input } from "../form/Input.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { isKey } from "../internal/keys.js";
import { useIsMac } from "../internal/platform.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { useMessages } from "../locale/LocaleProvider.js";
import type { Messages } from "../locale/messages.js";
import { Popover } from "../popover/Popover.js";
import { Toggle } from "../toggle/Toggle.js";
import { Toolbar } from "../toolbar/Toolbar.js";
import {
  applyInputRule, cleanZwsp, emptyParagraph, formatsAt, indent, insertBreak, insertContent, insertDivider, insertText, joinBackward,
  NO_FORMATS, needsNormalize, normalize, outdent, rangeIn, restoreSelection, sameFormats, saveSelection, selectLink, setBlock,
  splitBlock, toggleList, toggleMark, toggleQuote, type Formats, type SavedSelection,
} from "./editing.js";
import { History, type ChangeKind } from "./history.js";
import { icons } from "./icons.js";
import { build, parse, safeHref, textLength, toValue } from "./schema.js";
import { richTextEditorMessages } from "./messages.js";

export type RichTextTool =
  | "bold" | "italic" | "underline" | "strike" | "code" | "link"
  | "heading2" | "heading3" | "bulletList" | "orderedList" | "quote" | "codeBlock" | "divider"
  | "undo" | "redo";
/** What `handleRef.run` takes: a tool, or "paragraph" (the selected blocks back to body text). */
export type RichTextCommand = Exclude<RichTextTool, "link"> | "paragraph";

/** The toolbar a RichTextEditor shows by default; "|" separates groups. */
export const defaultRichTextTools: (RichTextTool | "|")[] = [
  "heading2", "heading3", "|", "bold", "italic", "underline", "strike", "code", "link", "|",
  "bulletList", "orderedList", "quote", "codeBlock", "divider", "|", "undo", "redo",
];

export interface RichTextEditorHandle {
  focus(): void;
  /** Runs a command on the selection (or where it was last), as the toolbar would. */
  run(command: RichTextCommand): void;
  /** Puts HTML (cleaned like a paste) or plain text in at the selection. */
  insert(content: { html?: string; text?: string }): void;
  undo(): void;
  redo(): void;
  /** The value now (also between renders). */
  getHTML(): string;
  /** The text a reader sees, blocks on lines of their own. */
  getText(): string;
}

export interface RichTextEditorProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "children" | "contentEditable" | "role" | "onInput"> {
  /** The document as HTML (controlled). Whatever comes in is cleaned to the editor's elements; the value it reports is
   * that clean HTML ("" when empty). */
  value?: string;
  defaultValue?: string;
  onValueChange?: (html: string) => void;
  /** Submitted with a form under this name (the HTML). */
  name?: string;
  /** The id of the form it belongs to, when it isn't inside it. */
  form?: string;
  placeholder?: string;
  disabled?: boolean;
  /** Shown and selectable, not editable; the toolbar is hidden. */
  readOnly?: boolean;
  required?: boolean;
  /** Characters allowed (the text a reader sees, not the HTML). Going over is allowed while typing and makes the value
   * invalid, like Textarea's limit. */
  maxLength?: number;
  /** The character count under the text (default: shown when `maxLength` is set). */
  showCount?: boolean;
  /** The toolbar's tools in order, "|" between groups (default `defaultRichTextTools`); false for none. The keyboard
   * shortcuts and Markdown rules work either way. */
  tools?: (RichTextTool | "|")[] | false;
  /** Controls at the toolbar's end (a "save" button, a menu). */
  toolbarEnd?: ReactNode;
  /** Markdown as you type: "## ", "- ", "1. ", "> ", "```", "---", **bold**, *italic*, `code`, ~~strike~~ (default true). */
  inputRules?: boolean;
  /** The text area's height limits (CSS lengths or px); between them it grows with the text, past the max it scrolls. */
  minHeight?: number | string;
  maxHeight?: number | string;
  autoFocus?: boolean;
  /** Replaces any of the built-in strings (tool names, the hint, the link popover, the counter). */
  labels?: Partial<Messages["richTextEditor"]>;
  handleRef?: Ref<RichTextEditorHandle>;
}

const isMacNow = () => typeof navigator !== "undefined" && /Mac|iP/.test(navigator.platform);
/** A count for the server and the hydrating render, before the DOM can be measured: the value's text, tags dropped. */
const roughCount = (html: string) =>
  html.replace(/<[^>]*>/g, "").replace(/&(amp|lt|gt|quot|#39|nbsp);/g, "_").length;
const len = (v: number | string | undefined) => (typeof v === "number" ? `${v}px` : v);

/** A host name typed without a scheme ("example.com/docs"): it gets https://. */
const BARE_HOST = /^(?:[\p{L}\p{N}-]+\.)+[\p{L}]{2,}(?::\d+)?(?:[/?#]|$)/u;
export function normalizeHref(input: string): string | null {
  const t = input.trim();
  if (!t) return null;
  return safeHref(BARE_HOST.test(t) ? `https://${t}` : t);
}

/**
 * A rich text editor with no dependencies and no `document.execCommand`: a contenteditable textbox whose document is
 * kept to a small schema (paragraphs, headings 2–3, lists, quotes, code blocks, dividers; bold, italic, underline,
 * strikethrough, inline code, links). Every change, paste and drop goes through one cleaner that rebuilds the DOM from
 * an allowlist. Its own undo history, Markdown input rules, keyboard shortcuts (none while an IME is composing), a
 * formatting Toolbar of Toggles, a link popover, a character count, and a form value (`name`, reset, Field).
 */
export function RichTextEditor(props: RichTextEditorProps) {
  const {
    value: valueProp, defaultValue = "", onValueChange, name, form, placeholder, disabled: disabledProp, readOnly = false, required: requiredProp,
    maxLength, showCount = maxLength !== undefined, tools = defaultRichTextTools, toolbarEnd, inputRules = true, minHeight, maxHeight, autoFocus,
    labels, handleRef, id: idProp, className, style, ref,
    "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, "aria-describedby": ariaDescribedby, "aria-invalid": ariaInvalid,
    ...rest
  } = props;
  const m = { ...useMessages(richTextEditorMessages), ...labels };
  const uid = useId();
  const fieldCtx = useFieldContext();
  const field = useFieldControl({ id: idProp, required: requiredProp, disabled: disabledProp, "aria-describedby": ariaDescribedby, "aria-invalid": ariaInvalid });
  const disabled = !!field.disabled;
  const editable = !disabled && !readOnly;
  const contentId = field.id ?? `${uid}c`;
  const hintId = `${uid}h`, countId = `${uid}n`;
  const mac = useIsMac();

  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const [count, setCount] = useState(() => roughCount(value));
  const [empty, setEmpty] = useState(!value);
  const [formats, setFormats] = useState<Formats>(NO_FORMATS);
  const [undoable, setUndoable] = useState({ undo: false, redo: false });
  const [, bump] = useReducer((x: number) => x + 1, 0);

  const box = useRef<HTMLDivElement>(null);
  const boxRef = useMergedRefs(box, ref);
  const content = useRef<HTMLDivElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const valueInput = useRef<HTMLInputElement>(null);
  const [history] = useState(() => new History());
  /** The value the DOM shows (what was last loaded or reported). */
  const shown = useRef<string | null>(null);
  const composing = useRef(false);
  /** Esc was pressed: the next Tab leaves the editor even in a list. */
  const tabLeaves = useRef(false);
  /** The selection when it last was in the editor (toolbar commands and the link popover act on it). */
  const saved = useRef<SavedSelection | null>(null);
  /** A drag that started in the editor: its drop is a move the browser makes (the input after it is cleaned). */
  const dragging = useRef(false);

  const refresh = (el: HTMLElement) => {
    setCount(textLength(el));
    const f = formatsAt(el, rangeIn(el));
    setFormats((old) => (sameFormats(old, f) ? old : f));
    setUndoable((old) => (old.undo === history.canUndo && old.redo === history.canRedo ? old : { undo: history.canUndo, redo: history.canRedo }));
  };
  const report = (el: HTMLElement) => {
    const v = toValue(el);
    setEmpty(v === "");
    refresh(el);
    if (v === shown.current) return;
    shown.current = v;
    setValue(v);
    // A render even when a controlled parent doesn't take the value, so the effect below puts its value back.
    bump();
  };
  const commit = (kind: ChangeKind) => {
    const el = content.current;
    if (!el) return;
    history.record({ html: el.innerHTML, selection: saveSelection(el) }, kind);
    report(el);
    // A change made here (Enter, a paste, a command) moves the caret without the browser scrolling to it.
    if (kind === "other" && el.contains(el.ownerDocument.activeElement)) {
      const at = rangeIn(el)?.startContainer;
      const block = at && (at.nodeType === 1 ? (at as Element) : at.parentElement)?.closest("p, h2, h3, pre, li");
      block?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    }
  };
  const load = (html: string, keepSelection: boolean) => {
    const el = content.current;
    if (!el) return;
    const sel = keepSelection ? saveSelection(el) : null;
    el.replaceChildren(build(parse(html), el.ownerDocument));
    if (!el.firstChild) el.append(emptyParagraph(el.ownerDocument));
    if (sel) restoreSelection(el, sel);
    shown.current = toValue(el);
    history.reset({ html: el.innerHTML, selection: sel });
    setEmpty(shown.current === "");
    refresh(el);
  };

  // The value into the DOM: on mount, when it changes from outside, and when a controlled parent didn't take a change
  // (its value then differs from what the DOM shows, like a controlled <input>).
  useLayoutEffect(() => {
    if (value === shown.current) return;
    const el = content.current;
    load(value, !!el && el.contains(el.ownerDocument.activeElement));
  });

  useLayoutEffect(() => {
    if (autoFocus && editable) content.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The selection's formats for the toolbar, and where it was for commands run from outside the editor.
  useEffect(() => {
    const onSelection = () => {
      const el = content.current;
      if (!el || !rangeIn(el)) return;
      saved.current = saveSelection(el);
      const f = formatsAt(el, rangeIn(el));
      setFormats((old) => (sameFormats(old, f) ? old : f));
    };
    document.addEventListener("selectionchange", onSelection);
    return () => document.removeEventListener("selectionchange", onSelection);
  }, []);

  // A label pointing at the editor (a Field's) focuses it, as it would an input.
  useEffect(() => {
    const el = content.current;
    if (!el || !el.id) return;
    const labels = [...el.ownerDocument.querySelectorAll<HTMLLabelElement>(`label[for="${CSS.escape(el.id)}"]`)];
    const click = (e: MouseEvent) => {
      e.preventDefault();
      el.focus();
    };
    for (const l of labels) l.addEventListener("click", click);
    return () => labels.forEach((l) => l.removeEventListener("click", click));
  }, [contentId]);

  // A form reset: the first value again (uncontrolled), with a fresh history.
  useFormReset(box, () => {
    if (valueProp !== undefined) return;
    load(defaultValue, false);
    setValue(defaultValue);
  });

  // The form value's validity: required and the character limit, with this editor's own messages.
  const over = maxLength !== undefined ? count - maxLength : 0;
  useLayoutEffect(() => {
    const input = valueInput.current;
    if (!input) return;
    input.setCustomValidity(over > 0 ? m.over(over, maxLength!) : field.required && empty ? m.required : "");
  });

  // ---- Commands ----

  /** Makes sure there is a selection in the editor to act on: where it last was, else the end. */
  const ensureSelection = (el: HTMLElement) => {
    if (rangeIn(el)) return;
    const active = el.ownerDocument.activeElement;
    if (!toolbar.current?.contains(active)) el.focus({ preventScroll: true });
    restoreSelection(el, saved.current);
  };
  const run = (command: RichTextCommand) => {
    const el = content.current;
    if (!el || !editable) return;
    ensureSelection(el);
    switch (command) {
      case "bold": toggleMark(el, "strong"); break;
      case "italic": toggleMark(el, "em"); break;
      case "underline": toggleMark(el, "u"); break;
      case "strike": toggleMark(el, "s"); break;
      case "code": toggleMark(el, "code"); break;
      case "paragraph": setBlock(el, "p", false); break;
      case "heading2": setBlock(el, "h2"); break;
      case "heading3": setBlock(el, "h3"); break;
      case "codeBlock": setBlock(el, "pre"); break;
      case "bulletList": toggleList(el, "ul"); break;
      case "orderedList": toggleList(el, "ol"); break;
      case "quote": toggleQuote(el); break;
      case "divider": insertDivider(el); break;
      case "undo": return undo();
      case "redo": return redo();
    }
    history.breakRun();
    commit("other");
    history.breakRun();
  };
  const restore = (state: { html: string; selection: SavedSelection | null } | null) => {
    const el = content.current;
    if (!el || !state) return;
    el.innerHTML = state.html;
    if (state.selection) restoreSelection(el, state.selection);
    report(el);
  };
  const undo = () => restore(history.undo());
  const redo = () => restore(history.redo());

  // ---- The link popover ----

  const [linkOpen, setLinkOpen] = useState(false);
  const [linkHref, setLinkHref] = useState("");
  const [linkText, setLinkText] = useState("");
  const [linkError, setLinkError] = useState(false);
  const [linkState, setLinkState] = useState({ collapsed: true, had: false });
  const openLink = () => {
    const el = content.current;
    if (!el || !editable) return;
    ensureSelection(el);
    const range = rangeIn(el);
    if (range?.collapsed) selectLink(el);
    const f = formatsAt(el, rangeIn(el));
    if (f.block === "pre") return;
    saved.current = saveSelection(el);
    setLinkHref(f.href ?? "");
    setLinkText("");
    setLinkError(false);
    setLinkState({ collapsed: !!rangeIn(el)?.collapsed, had: !!f.href });
    setLinkOpen(true);
  };
  /** Back into the editor, at the selection the popover acted on. */
  const backToEditor = () => {
    const el = content.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    restoreSelection(el, saved.current);
  };
  const applyLink = () => {
    const href = normalizeHref(linkHref);
    if (!href) {
      setLinkError(true);
      return;
    }
    const el = content.current;
    if (!el) return;
    backToEditor();
    const range = rangeIn(el);
    if (!range || range.collapsed) insertText(el, linkText.trim() || href, { mark: "a", href });
    else toggleMark(el, "a", { on: true, href });
    // The caret after the link: what is typed next isn't part of it.
    const after = rangeIn(el);
    if (after) {
      after.collapse(false);
      toggleMark(el, "a", { on: false });
    }
    history.breakRun();
    commit("other");
    setLinkOpen(false);
  };
  const onLinkKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229 || (e.target as HTMLElement).tagName !== "INPUT") return;
    // Also keeps the browser from submitting the form the editor is in (implicit submission).
    e.preventDefault();
    applyLink();
  };
  const removeLink = () => {
    const el = content.current;
    if (!el) return;
    backToEditor();
    if (rangeIn(el)?.collapsed) selectLink(el);
    toggleMark(el, "a", { on: false });
    history.breakRun();
    commit("other");
    setLinkOpen(false);
  };

  // ---- Input ----

  /** After the browser changed the DOM (typing, deleting, a spell-check fix, a drag inside): clean it up and record it. */
  const afterInput = (type: string) => {
    const el = content.current;
    if (!el) return;
    if (needsNormalize(el)) normalize(el);
    cleanZwsp(el);
    if (type === "insertText") {
      commit("insert");
      if (inputRules && applyInputRule(el)) {
        history.breakRun();
        commit("other");
        history.breakRun();
      }
      return;
    }
    commit(type.startsWith("delete") ? "delete" : type === "insertCompositionText" || type === "insertReplacementText" ? "insert" : "other");
  };

  // Native beforeinput (React's onBeforeInput is a different, older event): the browser's own formatting and
  // structure changes are replaced with the editor's.
  const latest = useRef({ undo, redo, run, editable, commit });
  latest.current = { undo, redo, run, editable, commit };
  useEffect(() => {
    const el = content.current;
    if (!el) return;
    const before = (e: InputEvent) => {
      const l = latest.current;
      if (!l.editable || e.isComposing || composing.current) return;
      const formats: Record<string, RichTextCommand> = { formatBold: "bold", formatItalic: "italic", formatUnderline: "underline", formatStrikeThrough: "strike" };
      if (e.inputType === "historyUndo") return e.preventDefault(), l.undo();
      if (e.inputType === "historyRedo") return e.preventDefault(), l.redo();
      if (formats[e.inputType]) return e.preventDefault(), l.run(formats[e.inputType]!);
      if (e.inputType === "insertParagraph") {
        e.preventDefault();
        splitBlock(el);
        return l.commit("other");
      }
      if (e.inputType === "insertLineBreak") {
        e.preventDefault();
        insertBreak(el);
        return l.commit("other");
      }
      if (e.inputType === "formatIndent" || e.inputType === "formatOutdent") {
        e.preventDefault();
        if (e.inputType === "formatIndent" ? indent(el) : outdent(el)) l.commit("other");
        return;
      }
      // Formatting the schema has no place for (colour, alignment, sub/superscript, fonts): not applied.
      if (e.inputType.startsWith("format")) e.preventDefault();
    };
    el.addEventListener("beforeinput", before);
    return () => el.removeEventListener("beforeinput", before);
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = content.current;
    if (!el || !editable) return;
    // While an IME composes (Hangul, kana) keys belong to it: no shortcut, no rule, no structure change.
    if (e.nativeEvent.isComposing || e.keyCode === 229 || composing.current) return;
    const isMac = isMacNow();
    const mod = isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
    if (e.key === "Escape") {
      tabLeaves.current = true;
      return;
    }
    if (e.key === "Tab") {
      const leave = tabLeaves.current;
      tabLeaves.current = false;
      if (leave || mod || e.altKey) return;
      if (e.shiftKey ? outdent(el) : indent(el)) {
        e.preventDefault();
        history.breakRun();
        commit("other");
      }
      return;
    }
    tabLeaves.current = false;
    const key = (cmd: RichTextCommand | "link" | "undo" | "redo") => {
      e.preventDefault();
      if (cmd === "link") openLink();
      else run(cmd);
    };
    if (mod && !e.altKey) {
      if (isKey(e.nativeEvent, "z")) return key(e.shiftKey ? "redo" : "undo");
      if (!isMac && !e.shiftKey && isKey(e.nativeEvent, "y")) return key("redo");
      if (!e.shiftKey) {
        if (isKey(e.nativeEvent, "b")) return key("bold");
        if (isKey(e.nativeEvent, "i")) return key("italic");
        if (isKey(e.nativeEvent, "u")) return key("underline");
        if (isKey(e.nativeEvent, "e")) return key("code");
        if (isKey(e.nativeEvent, "k")) return key("link");
      } else {
        if (isKey(e.nativeEvent, "x")) return key("strike");
        if (e.code === "Digit7") return key("orderedList");
        if (e.code === "Digit8") return key("bulletList");
        if (e.code === "Digit9") return key("quote");
      }
    }
    if (mod && e.altKey && !e.shiftKey) {
      if (e.code === "Digit0") return key("paragraph");
      if (e.code === "Digit2") return key("heading2");
      if (e.code === "Digit3") return key("heading3");
    }
    if (e.key === "Enter" && !mod && !e.altKey) {
      e.preventDefault();
      if (e.shiftKey) insertBreak(el);
      else splitBlock(el);
      history.breakRun();
      commit("other");
      return;
    }
    if (e.key === "Backspace" && !mod && !e.altKey && !e.shiftKey && joinBackward(el)) {
      e.preventDefault();
      history.breakRun();
      commit("other");
      return;
    }
    if (/^(Arrow|Home|End|Page)/.test(e.key)) history.breakRun();
  };

  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const el = content.current;
    if (!el || !editable) return;
    e.preventDefault();
    const html = e.clipboardData.getData("text/html");
    const text = e.clipboardData.getData("text/plain");
    if (!html && !text) return;
    insertContent(el, html ? { html, text } : { text });
    history.breakRun();
    commit("other");
    history.breakRun();
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    const el = content.current;
    if (!el) return;
    if (!editable) return e.preventDefault();
    if (dragging.current) return; // a move inside the editor: the browser does it, the input after it is cleaned
    e.preventDefault();
    const html = e.dataTransfer.getData("text/html");
    const text = e.dataTransfer.getData("text/plain");
    if (!html && !text) return;
    // The caret where the pointer is (caretPositionFromPoint; caretRangeFromPoint in older WebKit).
    const doc = el.ownerDocument as Document & {
      caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
    };
    let range: Range | null = null;
    const pos = doc.caretPositionFromPoint?.(e.clientX, e.clientY);
    if (pos) {
      range = doc.createRange();
      range.setStart(pos.offsetNode, pos.offset);
    } else range = doc.caretRangeFromPoint?.(e.clientX, e.clientY) ?? null;
    if (range && el.contains(range.startContainer)) {
      range.collapse(true);
      el.focus({ preventScroll: true });
      const sel = doc.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    } else ensureSelection(el);
    insertContent(el, html ? { html, text } : { text });
    history.breakRun();
    commit("other");
  };

  useImperativeHandle(handleRef, () => ({
    focus: () => content.current?.focus(),
    run,
    insert: (c) => {
      const el = content.current;
      if (!el || !editable) return;
      ensureSelection(el);
      insertContent(el, c);
      history.breakRun();
      commit("other");
    },
    undo,
    redo,
    getHTML: () => (content.current ? toValue(content.current) : value),
    getText: () => [...(content.current?.querySelectorAll("p, h2, h3, pre") ?? [])].map((b) => (b.textContent ?? "").replaceAll("​", "")).join("\n"),
  }));

  // ---- Rendering ----

  const keys = (k: string) => (mac ? k.replace("Mod+Shift+", "⇧⌘").replace("Mod+Alt+", "⌥⌘").replace("Mod+", "⌘") : k.replace("Mod+", "Ctrl+"));
  const shortcut: Partial<Record<RichTextTool, string>> = {
    bold: "Mod+B", italic: "Mod+I", underline: "Mod+U", strike: "Mod+Shift+X", code: "Mod+E", link: "Mod+K",
    heading2: "Mod+Alt+2", heading3: "Mod+Alt+3", bulletList: "Mod+Shift+8", orderedList: "Mod+Shift+7", quote: "Mod+Shift+9",
    undo: "Mod+Z", redo: mac ? "Mod+Shift+Z" : "Mod+Y",
  };
  const inCode = formats.block === "pre";
  const pressed: Partial<Record<RichTextTool, boolean>> = {
    bold: formats.marks.has("strong"), italic: formats.marks.has("em"), underline: formats.marks.has("u"), strike: formats.marks.has("s"),
    code: formats.marks.has("code"), link: formats.marks.has("a"), heading2: formats.block === "h2", heading3: formats.block === "h3",
    bulletList: formats.list === "ul", orderedList: formats.list === "ol", quote: formats.quote, codeBlock: inCode,
  };
  const keepFocus = (e: { preventDefault(): void }) => e.preventDefault(); // a click keeps the editor's focus and selection
  const tool = (t: RichTextTool, i: number) => {
    const label = m[t];
    const title = shortcut[t] ? `${label} (${keys(shortcut[t]!)})` : label;
    const off = disabled || ((t === "bold" || t === "italic" || t === "underline" || t === "strike" || t === "code" || t === "link") && inCode);
    if (t === "undo" || t === "redo" || t === "divider") {
      const can = t === "undo" ? undoable.undo : t === "redo" ? undoable.redo : !inCode;
      return <IconButton key={i} size="sm" label={label} title={title} icon={icons[t]} disabled={disabled || !can} onMouseDown={keepFocus} onClick={() => run(t)} />;
    }
    if (t === "link") {
      return (
        <Popover
          key={i}
          open={linkOpen}
          onOpenChange={(o) => {
            if (o) openLink();
            else {
              setLinkOpen(false);
              // Escape (focus was handed to the trigger) goes back to the text; a click elsewhere keeps its focus.
              const a = document.activeElement;
              if (!a || a === document.body || toolbar.current?.contains(a)) backToEditor();
            }
          }}
          aria-label={m.linkTitle}
          className="rte-link"
          side="bottom"
          align="start"
          trigger={<Toggle label={label} title={title} icon={icons.link} pressed={!!pressed.link} disabled={off} onMouseDown={keepFocus} />}
          content={
            // Not a <form>: the editor is usually inside one, and a form in a form is invalid HTML (Enter submitted the
            // inner one for real in Chromium and Firefox). Enter in a field applies; it never reaches the outer form.
            <div className="rte-link-form" onKeyDown={onLinkKey}>
              <Field label={m.linkUrl} error={linkError ? m.linkInvalid : undefined}>
                <Input
                  data-autofocus
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  spellCheck={false}
                  placeholder="https://"
                  value={linkHref}
                  onChange={(e) => {
                    setLinkHref(e.target.value);
                    setLinkError(false);
                  }}
                />
              </Field>
              {linkState.collapsed && !linkState.had && (
                <Field label={m.linkText}>
                  <Input value={linkText} onChange={(e) => setLinkText(e.target.value)} />
                </Field>
              )}
              <div className="rte-link-actions">
                {linkState.had && <Button type="button" variant="transparent" size="sm" onClick={removeLink}>{m.linkRemove}</Button>}
                <Button type="button" variant="primary" size="sm" onClick={applyLink}>{m.linkApply}</Button>
              </div>
            </div>
          }
        />
      );
    }
    return <Toggle key={i} label={label} title={title} icon={icons[t]} pressed={!!pressed[t]} disabled={off} onMouseDown={keepFocus} onPressedChange={() => run(t)} />;
  };
  const groups: RichTextTool[][] = [];
  if (tools) {
    let g: RichTextTool[] = [];
    for (const t of tools) {
      if (t === "|") {
        if (g.length) groups.push(g);
        g = [];
      } else g.push(t);
    }
    if (g.length) groups.push(g);
  }

  const labelledBy = ariaLabelledby ?? (ariaLabel === undefined ? fieldCtx?.labelId : undefined);
  const invalid = field["aria-invalid"] ?? (over > 0 || undefined);
  const boxStyle = { ...style, "--rte-min-height": len(minHeight), "--rte-max-height": len(maxHeight) } as CSSProperties;

  return (
    <div
      ref={boxRef}
      className={cx("rte field-control", className)}
      data-disabled={disabled ? "" : undefined}
      data-readonly={readOnly ? "" : undefined}
      style={boxStyle}
      {...rest}
    >
      {/* The value for a form (named) and for validity (required, the limit, a Field's check): first in the box, so a
          Field reading its first control gets this one, not the link popover's. */}
      <input
        ref={valueInput}
        className="rte-value"
        name={name}
        form={form}
        value={value}
        onChange={() => {}}
        required={field.required}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden
        // Outside a Field nobody shows the message: the editor takes focus and its box shakes.
        onInvalid={(e) => {
          if (fieldCtx) return;
          e.preventDefault();
          shake(box.current);
          content.current?.focus();
        }}
      />
      {groups.length > 0 && !readOnly && (
        <Toolbar ref={toolbar} className="rte-toolbar" aria-label={m.toolbar} aria-controls={contentId}>
          {groups.map((g, gi) => [
            gi > 0 && <Toolbar.Separator key={`s${gi}`} />,
            <Toolbar.Group key={`g${gi}`}>{g.map((t, ti) => tool(t, gi * 100 + ti))}</Toolbar.Group>,
          ])}
          {toolbarEnd && <div className="rte-toolbar-end">{toolbarEnd}</div>}
        </Toolbar>
      )}
      <div
        ref={content}
        id={contentId}
        className="rte-content"
        role="textbox"
        aria-multiline="true"
        aria-label={labelledBy ? undefined : (ariaLabel ?? m.label)}
        aria-labelledby={labelledBy}
        aria-describedby={cx(field["aria-describedby"], editable && hintId, showCount && countId) || undefined}
        aria-required={field.required || undefined}
        aria-readonly={readOnly || undefined}
        aria-disabled={disabled || undefined}
        aria-invalid={invalid}
        aria-placeholder={placeholder}
        data-placeholder={placeholder}
        data-empty={empty ? "" : undefined}
        contentEditable={editable}
        suppressContentEditableWarning
        spellCheck
        tabIndex={disabled ? undefined : 0}
        onKeyDown={onKeyDown}
        onInput={(e) => {
          const ne = e.nativeEvent as InputEvent;
          if (composing.current || ne.isComposing) return;
          afterInput(ne.inputType ?? "");
        }}
        onCompositionStart={() => {
          composing.current = true;
        }}
        onCompositionEnd={() => {
          composing.current = false;
          afterInput("insertCompositionText");
        }}
        onPaste={onPaste}
        onCut={() => history.breakRun()}
        onDragStart={() => {
          dragging.current = true;
        }}
        onDragEnd={() => {
          dragging.current = false;
        }}
        onDrop={onDrop}
        onPointerDown={() => history.breakRun()}
        onBlur={() => {
          history.breakRun();
          tabLeaves.current = false;
        }}
      />
      {showCount && (
        <div className="rte-foot">
          <span id={countId} className="rte-count field-count" data-tone={over > 0 ? "danger" : maxLength !== undefined && count >= maxLength * 0.9 ? "warning" : undefined}>
            {m.count(count, maxLength)}
          </span>
        </div>
      )}
      {editable && <span id={hintId} hidden>{m.hint}</span>}
    </div>
  );
}
