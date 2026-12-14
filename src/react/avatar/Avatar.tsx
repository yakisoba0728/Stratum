import { Children, useState, type ComponentProps, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { avatarGroupMessages } from "./messages.js";

/** "Jane Doe" → "JD", "김민수" → "김", "ada" → "A". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  const first = (w: string) => Array.from(w)[0].toUpperCase();
  return words.length > 1 ? first(words[0]) + first(words[words.length - 1]) : first(words[0]);
}

export interface AvatarProps extends ComponentProps<"span"> {
  /** The person's or thing's name: the accessible name, and the initials shown when there is no image. */
  name?: string;
  src?: string;
  /** sm 24px, md 32px (default), lg 40px, xl 56px. Inside an AvatarGroup, the group's size applies. */
  size?: "sm" | "md" | "lg" | "xl";
}

const Person = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><circle cx="12" cy="9" r="4" /><path d="M4 20a8 8 0 0 1 16 0z" /></svg>
);

/** A round image that falls back to initials (or a person glyph) while it loads and when it fails. */
export function Avatar({ name, src, size, className, ...rest }: AvatarProps) {
  // Keyed by src, so a new src starts over without an effect.
  const [loaded, setLoaded] = useState<string>();
  const [failed, setFailed] = useState<string>();
  const label = rest["aria-label"] ?? name;
  // A name from elsewhere on the page (aria-labelledby) names it too; hidden, that name was never used.
  const named = !!label || !!rest["aria-labelledby"];
  const showImage = src !== undefined && failed !== src;
  return (
    <span
      className={cx("avatar", size && size !== "md" && `avatar-${size}`, className)}
      role={named ? "img" : undefined}
      aria-label={label}
      aria-hidden={named ? undefined : true}
      {...rest}
    >
      <span className="avatar-fallback" aria-hidden>{name ? initials(name) : <Person />}</span>
      {showImage && (
        <img
          key={src}
          className="avatar-image"
          src={src}
          alt=""
          data-pending={loaded === src ? undefined : ""}
          onLoad={() => setLoaded(src)}
          onError={() => setFailed(src)}
          // An image that settled before React listened (cache, remount) gets no event: ask it. (naturalWidth can be
          // 0 for a loaded SVG without a size, so decode() decides.)
          ref={(img) => {
            if (img?.complete && loaded !== src) img.decode?.().then(() => setLoaded(src), () => setFailed(src));
          }}
        />
      )}
    </span>
  );
}

export interface AvatarGroupProps extends ComponentProps<"div"> {
  /** Avatars shown before the rest fold into a "+N" chip. */
  max?: number;
  size?: AvatarProps["size"];
  /** Accessible name of the "+N" chip. */
  moreLabel?: (hidden: number) => string;
  children?: ReactNode;
}

/** Overlapping avatars, each ringed in the surface colour, ending in "+N" when there are more than `max`. */
export function AvatarGroup(props: AvatarGroupProps) {
  const m = useMessages(avatarGroupMessages);
  const { max = Infinity, size, moreLabel = m.more, className, children, ...rest } = props;
  const all = Children.toArray(children);
  const hidden = all.length - max;
  return (
    <div role="group" className={cx("avatar-group", size && size !== "md" && `avatar-${size}`, className)} {...rest}>
      {hidden > 0 ? all.slice(0, max) : all}
      {hidden > 0 && <span className="avatar avatar-more" role="img" aria-label={moreLabel(hidden)}>+{hidden}</span>}
    </div>
  );
}
