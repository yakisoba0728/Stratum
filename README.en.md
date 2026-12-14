# Stratum

[한국어](README.md) · **English**

A general-purpose UI component library for any app. It refines the design rules (tokens, density, motion) of the PgBase admin UI.

- **One CSS file is all it takes.** Tokens, a minimal reset, base styles, component classes (`.btn`, `.dialog`, `.menu` …) and utility classes all live in a single `stratum.css`. Your app needs no build step for it.
- **Used like Tailwind, with no dependency.** Stratum ships its own utility classes such as `flex items-center gap-2`, `p-4`, `text-text-hint`, `bg-surface-2`, `rounded-md` and `md:grid-cols-2`. The values are Stratum tokens.
- **React 19 components included.** They come with accessibility (roles, keyboard, focus) and motion built in, and every component respects `prefers-reduced-motion`.

**Docs and explorer site: https://yaki.kr/Stratum/** (try every component live and copy its code; the site has a Korean/English switch)

> Status: 0.6.0. Published on the public npm registry as `@yakihyuk0728/stratum-ui` (Apache-2.0; npm rejected `stratum-ui` as too similar to the existing `stratumui`).

## Installation and usage

```bash
npm install @yakihyuk0728/stratum-ui react react-dom
```

To release a new version, bump `version` in `package.json`, commit, and push a tag with the same name (`v0.6.1`). `.github/workflows/release.yml` runs the checks and publishes to npm (requires the repository secret `NPM_TOKEN`).

### Importing the CSS

```css
/* app.css */
@import "@yakihyuk0728/stratum-ui/stratum.css"; /* tokens + minimal reset + base styles + components + utilities */
```

You can also import it from JS (`import "@yakihyuk0728/stratum-ui/stratum.css";`). The published `stratum.css` is a flattened file with no `@import` at all (a layer order declaration first, tokens outside any layer, everything else in `@layer stratum.* { … }` blocks). Bundlers such as webpack therefore can't mangle `@import … layer()` and drop styles. If you only need part of it, import the pieces separately.

| File | Contents |
| --- | --- |
| `@yakihyuk0728/stratum-ui/stratum.css` | Everything (bundled in the layer order below) |
| `@yakihyuk0728/stratum-ui/tokens.css` | Only the `:root` token variables |
| `@yakihyuk0728/stratum-ui/utilities.css` | Only the utility classes (they read the token variables, so use with `tokens.css`) |

With only `tokens.css` + `utilities.css` there is no reset, so `box-sizing` stays at the browser default (content-box). For something like `p-4 w-full` to size the same as with `stratum.css`, add one line to your app CSS: `*, ::before, ::after { box-sizing: border-box; }`.

### Utility classes

Names are close to Tailwind's; values are Stratum tokens. The full list is searchable on the playground's "Utilities" page (`npm run dev`).

- **Spacing is on a 4px grid:** `p-1` = 4px, `gap-2.5` = 10px. Steps are 0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16. `p px py pt pr pb pl ps pe`, `m mx my mt mr mb ml ms me` (+`-auto`; `ps pe ms me` are the line's start and end, so they flip in right-to-left text), `gap gap-x gap-y`.
- **Fixed sizes are on the 4px grid too:** `h-*`, `w-*`, `min-h-*` and `min-w-*` come in steps 4, 5, 6, 8, 10, 11, 12, 14, 15, 16 (16·20·24·32·40·44·48·56·60·64px). Squares are `size-4|5|6|8|10|12`.
- **Colors use the token name as is:** `text-*`, `bg-*` and `border-*` are followed by a color token name: `text-text-hint`, `bg-surface-2`, `border-accent`, `bg-danger-soft`. For neutral fills that must stay visible on a page, a card or a gray surface alike (chips, keycaps, counts), use the translucent `bg-fill` (`bg-fill-strong` for pressed/hover, `bg-accent-fill` for the accent color).
- **Text:** `text-xs|sm|base|md|title|display` (12·13·14·16·18·24px, line height included), `font-medium`, `font-mono`, `leading-4|5|6|7` (16·20·24·28px), `leading-none|tight`, `tracking-wide|wider` (0.025·0.05em), `underline`, `no-underline`, `truncate`, `text-ellipsis`, `list-none`, `list-disc|decimal` and so on. The reset removes indentation, vertical margins and bullets from a `<ul>`/`<ol>` that has a class (unclassed lists in body text keep them). If you need bullets, write `list-disc pl-5`. For landing pages there are fluid sizes `text-hero|headline|lead` (40→64, 28→40, 18→20px depending on viewport width, with line height and letter spacing; tokens `--text-hero` etc.) and line wrapping `text-balance|pretty`.
- **Shape:** `rounded-xs|sm|md|lg|full`, `shadow-1|2`, `border` (1px `--color-line`, per side `border-t|r|b|l`), `border-dashed`, `ring`, `divide-y`. When you also give a color, as in `border border-accent`, the color wins. Use `border-dashed` with the four-sided `border` (the reset doesn't zero border widths, so on an element with a single-side border the other sides would show at the default width).
- **When classes overlap, the narrower one wins (same order as Tailwind):** `mt-4` in `m-auto mt-4`, `overflow-y-auto` in `overflow-hidden overflow-y-auto`, `items-start` in `place-items-center items-start`. Long-word wrapping is `break-words` (`overflow-wrap: break-word`); to let flex and grid items shrink as well, use `wrap-anywhere` (`anywhere`).
- **`ring` and `shadow-*` are both `box-shadow`, so used together only the `shadow-*` generated later survives.** If you need both, combine them into one `box-shadow` in your own CSS.
- **Layout:** `flex`, `grid`, `grid-cols-1…6|12`, `col-span-*`, `items-*`, `justify-*`, `justify-self-start|center|end`, `justify-items-start|center`, `place-items-center`, `content-start`, `w-full`, `max-w-xs…7xl` (320…1280px), `aspect-auto|square|video|4/3|3/2`, `size-*`, `relative`, `sticky`, `overflow-*`, `overscroll-contain`, `sr-only` and so on.
- **Responsive prefixes exist only for layout utilities:** `sm:` (640px and up), `md:` (768px and up), `lg:` (1024px and up), `xl:` (1280px and up), `max-sm:` (below 640px), `max-md:` (below 768px). They apply to display, flex direction/wrap/grow, `items-*`, `justify-start|center|end|between`, `self-*`, `grid-cols-*`, `col-span-*`, `gap-*`, `p|px|py-0|2|3|4|6|8`, `w-full|auto` and `text-left|center|right`.
- **Not included:** arbitrary values (`p-[13px]`) and state variants (`hover:`, `focus:`, `dark:`). Every class is pregenerated in the file (no build, no purge), so these can't be produced. Write them in your own CSS or `style`. Component classes already handle states.

### Layer order

`stratum.css` is bundled in the order `@layer stratum.reset, stratum.base, stratum.components, stratum.utilities`. Later layers win.

- Utilities beat component classes: in `<button class="btn w-full">`, `w-full` applies.
- App CSS outside any layer beats both: writing `.btn { … }` in your app CSS overrides Stratum regardless of selector specificity.

### Theming

Colors stay as `light-dark()` and `color-mix()` expressions, so changing just `--color-accent` carries hover, active, soft, focus ring and background tint along with it.

```css
/* Place after importing stratum.css. Tokens are outside any layer too, so for the same :root selector the later one wins. */
:root { --color-accent: light-dark(#6a45c2, #b9a2f0); } /* light, dark */
```

- A single color works, but text on the accent color (`--color-accent-text`) is white in light mode and near-black in dark mode, so it's better to give a pair that keeps contrast in both themes.
- The theme follows the OS by default; pin it with `<html data-theme="light">` or `"dark"`.
- On the playground's "Theme" page you can change the accent color and see real components and token swatches.

### Supported browsers

Built and tested against Chrome/Edge 123+, Safari 17.5+ and Firefox 129+ (Playwright's Chromium, WebKit and Firefox).

- Color tokens use `light-dark()` (Chrome 123, Safari 17.5, Firefox 120) and `color-mix()`, so colors break in older browsers.
- Overlays use the `popover` attribute (Firefox 125, Safari 17) and `<dialog>`.
- Entry transitions are built with `@starting-style` (Chrome 117, Safari 17.5, Firefox 129); below that, things appear immediately without a transition.
- Some effects only animate in engines that support them: the `overlay` transition on closing overlays (Chromium; see "Known limitations" below) and the `<details>` Accordion height (`interpolate-size`, Chromium).

### Reduced motion

Under the OS "reduce motion" setting (`prefers-reduced-motion: reduce`), changes happen immediately with no movement or scaling, and only floating panels (Popover, Menu, Tooltip, HoverCard) fade briefly. Progress indicators (spinners, progress bars) don't stop; they spin slowly. To turn on the same state in an app or test, set `<html data-motion="reduce">`.

These rules are `!important` in the `stratum.base` layer, so even app CSS outside the layers can't override them. For elements whose own motion must stay as is (for example a custom loading indicator), add `data-motion-exempt`. That element and everything inside it is excluded from the global rules (movement-distance tokens such as `--rise` are still 0 inside it). Reducing motion is then up to that element's own CSS.

```html
<div class="my-loader" data-motion-exempt>…</div>
```

### Landing page blocks

The same tokens build marketing and landing pages, not just app screens. Everything below is a CSS class, so it works without React (only the animated `Reveal` needs a script). See the playground's "Marketing blocks" and "Landing (composition)" pages.

| Class | Contents |
| --- | --- |
| `.container` (`-sm\|md\|lg\|full`) | Centered, max width (default 1200px; 720, 960, 1440px, or `--container-w`) and side padding of 16, 24, 32px (from 640 and 1024px) |
| `.section` (`-sm\|lg`), `.section-header` (`-start`) > `.section-title` + `.section-description` | Vertical spacing between bands (56→96px by viewport), band header (centered or start-aligned). `.section` is an inline-size container (named `section`; see "Inside narrow frames" below) |
| `.eyebrow` (`-pill`) | Small accent-colored label above a heading (uppercase for Latin script) |
| `.hero` (`.hero-split`) > `.hero-content` (> `.eyebrow` + `.hero-title` + `.hero-lead` + `.hero-actions`) + `.hero-media` | Centered hero, or text and media side by side from 1024px. On phones the buttons go full width, one per line |
| `.feature-grid` (`-2\|3\|4`) > `.feature` (`.feature-card`) > `.icon-tile` (`-sm\|lg\|solid`) + `.feature-title` + `.feature-description` | Feature grid (as many columns as fit, or a fixed count), icon tile that sizes the svg inside |
| `.bento` (`-3`) > `.bento-cell` (`.bento-wide\|tall\|lg`, `.bento-cell-accent`, `.bento-cell-top`) | Grid of cards in different sizes (1, 2, 4 columns); spans two cells only when there is room. `.bento-cell-media` sticks to the bottom of the cell, or right below the text in a `.bento-cell-top` cell |
| `.cta-band` (`-split\|accent`) > `.cta-band-content` + `.cta-band-actions` | Closing call-to-action band. `accent` fills it with the accent color and inverts the buttons (in the dark theme, a deep accent mix plus text color so it isn't glaring; contrast 7:1 or more) |
| `ul.logo-cloud` > `li` | Row of customer/partner logos (28px, hint color, images in grayscale) |
| `.media` (`-contain\|elevated`) + `aspect-video\|square\|4/3` | Image, video or iframe filling a rounded frame, with an edge line |
| `.table` (`-zebra\|hover\|compact`), `.table-num`, `.table-wrap` | Static tables (comparison tables, props tables). When wide, use `.table-wrap` (horizontal scroll; `tabindex="0"`, `role="region"` and a name) |
| `.bg-grid`, `.bg-dots`, `.bg-glow` | Decorative backgrounds: grid and dots fading from the top, a soft accent glow. Follow the theme and disappear in forced colors (`--bg-size`, `--bg-mask`) |
| `.reveal`, `.reveal-group` | Reveal on scroll. Only elements a script marks `data-reveal="hidden"` are hidden, and they rise in on `"shown"` (`--reveal-i`, `--reveal-stagger` for staggering). `Reveal` and `useReveal` set these for you |

```tsx
<TopNav menuFooter={<Button href="/signup" block>Start for free</Button>}>
  <TopNav.Brand href="/" mark={<Logo />}>Stratum</TopNav.Brand>
  <TopNav.Links>
    <TopNav.Link href="/features" current>Features</TopNav.Link>
    <TopNav.Link href="/pricing">Pricing</TopNav.Link>
    <TopNav.Group label="Resources"><TopNav.Link href="/docs">Docs</TopNav.Link><TopNav.Link href="/blog">Blog</TopNav.Link></TopNav.Group>
  </TopNav.Links>
  <TopNav.Actions><Button href="/signup" size="sm">Get started</Button></TopNav.Actions>
</TopNav>
<section className="hero container bg-grid bg-glow">
  <div className="hero-content">
    <p className="eyebrow">New</p>
    <h1 className="hero-title">Your team's schedules and files in one place</h1>
    <p className="hero-lead">We organize things so what you need shows up when you need it.</p>
    <div className="hero-actions"><Button href="/signup">Start for free</Button></div>
  </div>
</section>
<Reveal stagger as="ul" className="feature-grid feature-grid-3 container">…</Reveal>
<PricingTable defaultBilling="monthly">
  <PricingTable.Plan name="Team" price={{ monthly: "$12", yearly: "$120" }} highlighted features={["Unlimited projects", { label: "Audit log", included: false }]} cta={<Button href="/signup">Get started</Button>} />
</PricingTable>
```

- `TopNav.Links` must be a direct child of `TopNav` (the same links are drawn again in the drawer on narrow screens). The collapse width is `collapse="sm|md|lg"` (default md, 768px), measured against the viewport. For a bar inside a frame or preview, `collapseOn="container"` makes it follow the bar's own width (`data-collapse-on="container"`; the bar becomes an inline-size container). Items in a `TopNav.Group` are menu items (buttons), so they navigate through `onNavigate` (default `location.assign`).
- The TopNav background is `--topnav-bg` (default `--color-bg`). To match a white landing page, set `--topnav-bg: var(--color-surface)` on the bar or an ancestor. Once scrolled, it shows through at 80% of the same color.
- `data-scrolled` tracks both the page and the nearest scrolling ancestor (overflow-y auto or scroll). If the bar sits outside the scroll area (only the content pane below the bar scrolls), pass that element or a ref as `scrollTarget`.
- **Inside narrow frames (container queries):** the column counts of blocks (`.hero-split`, `.feature-grid-2|3|4`, `.bento`, `.cta-band-split`, stacked buttons on phones) shrink not only with viewport media queries but also with the width of the nearest query container. `.section` is a container from the start; for other frames such as a document preview or a side pane, give them `container-type: inline-size`. Since this only ever shrinks things, nothing changes when there is no container. The breakpoints are the viewport breakpoints minus the side padding of `.container` (960, 720, 592px), so inside a full-width `.section.container` the layout switches at the same viewport widths. `.logo-cloud` already wraps by its own width.
  - Note: an inline-size container doesn't take its width from its content, so a `.section` inside a parent that shrinks to fit its content (inline-block, float, absolute without a width, an item in a horizontal flex row, a grid that centers its items) collapses to just its padding. Give it a width there, e.g. `width: 100%`. App CSS that uses unnamed `@container` queries may now also treat `.section` as the nearest container.
- `.container` and `.table` share names with Tailwind classes (they clash if used together).

### If you must use it with Tailwind

Stratum is designed to be used without Tailwind. To use the tokens in a Tailwind v4 app, import `@yakihyuk0728/stratum-ui/tokens.css` after Tailwind and register the tokens you need in your own `@theme` under the same names (with placeholder values such as `--color-accent: #336791;`). Tailwind's `bg-accent` then reads `var(--color-accent)`, and the actual value comes from the `:root` in `tokens.css`, which sits outside any layer. Neither mixing all of `stratum.css` with Tailwind (same-named utilities, layer order) nor this approach is tested in the repository.

### React

```tsx
import { useState } from "react";
import { Button, ConfirmDialog, Menu, Toaster, toast, Tooltip, IconButton } from "@yakihyuk0728/stratum-ui";

export function Example() {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <Tooltip content="Refresh" shortcut="R">
        <IconButton label="Refresh" icon={<svg viewBox="0 0 24 24" aria-hidden>{/* … */}</svg>} />
      </Tooltip>
      <Menu trigger={<Button variant="secondary">More</Button>} align="end">
        <Menu.Item onSelect={() => toast("Duplicated", { tone: "success" })}>Duplicate</Menu.Item>
        <Menu.Separator />
        <Menu.Item tone="danger" onSelect={() => setConfirm(true)}>Delete</Menu.Item>
      </Menu>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        tone="danger"
        title="Delete this project?"
        description="This can't be undone."
        confirmLabel="Delete"
        onConfirm={async () => { await deleteProject(); toast("Deleted", { tone: "success" }); }}
      />
      <Toaster />
    </>
  );
}
```

Pretendard is the recommended font (without it, the system Korean font is used). For example:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
```

### Language

Component text is in Korean by default. Wrap your app in `LocaleProvider` (exported from `@yakihyuk0728/stratum-ui`) with `locale="en-US"` to get English built-in labels, empty states, screen reader announcements and messages. The same value also becomes the default `Intl` locale for dates, numbers and sorting.

```tsx
import { LocaleProvider } from "@yakihyuk0728/stratum-ui";

export function Root() {
  return (
    <LocaleProvider locale="en-US" messages={{ combobox: { empty: "Nothing found" } }}>
      <App />
    </LocaleProvider>
  );
}
```

- `locale` is a BCP 47 tag. A tag starting with `ko` picks the Korean message table; any other language gets the English one. An empty string is the same as no `locale` (the outer provider's, else the defaults).
- `messages` overrides texts per component section. Each component has its own section; see the `Messages` type for the available sections and keys.
- A prop given directly to a component (e.g. `emptyLabel`) still wins over both.
- When providers are nested, the inner one replaces the outer one.
- The message tables `koMessages` and `enMessages` and the types `Messages` and `PartialMessages` are exported too. Each component brings in only its own text, so a bundle holds the text of the components it uses; importing `koMessages` or `enMessages` brings in every component's text.

## Components

| Group | Exports | Notes |
| --- | --- | --- |
| Button | `Button`, `IconButton` | primary, secondary, transparent, danger; md, sm (IconButton: md, sm, xs); loading (keeps focus); with `href`, a link `<a>` that looks the same (when disabled, a disabled link without href) |
| Dialog | `Dialog` (+`Title`, `Description`, `Body`, `Actions`, `Icon`, `Close`), `ConfirmDialog` | Native `<dialog>`, confirm by typing a phrase, busy state during async work, bottom sheet on phones |
| Menu | `Menu` (+`Item`, `Label`, `Separator`, `RadioGroup`, `RadioItem`, `CheckboxItem`, `Sub`, `SubTrigger`, `SubContent`, `Chevron`) | A popover per button, sliding highlight, checkbox and radio items, submenus (→/Enter/Space opens, ←/Esc closes, opens on hover; on a phone a sheet with a "Back" row), Korean initial-consonant (choseong) typeahead |
| Popover | `Popover` | Non-modal panel, bottom sheet on phones |
| Tooltip | `Tooltip` | Delay (`delay`, default 500ms), warm-up, sliding between anchors, shown immediately on keyboard focus, text or ReactNode `content` (the anchor's description is its text), inside a modal the bubble is inside the modal too |
| Toast | `toast()`, `toast.promise()`, `Toaster` | Tones neutral (default), success, info, warning, danger, loading; a separate timer per card; hover to expand and pause; also paused in hidden tabs; shown above modals; read out through live regions (danger is assertive); Alt+T focuses the latest toast (`hotkey`). `handle.update()` without a tone keeps the tone, except that loading becomes neutral. Position is set with CSS variables on `:root`: `--toaster-inset-inline-start` and `--toaster-inset-inline-end` (toasts stack centered in the space left after, say, a sidebar, and narrow to fit it; in RTL, start is the right side), `--toaster-offset` (bottom gap, default 24px). Give lengths with units |
| Tabs | `Tabs` (+`List`, `Tab`, `Panels`, `Panel`), `SegmentedControl` | Decelerating underline, direction-aware transitions, height follows the panel, vertical tabs (`orientation="vertical"`: ↑/↓, indicator runs vertically), manual activation (`activation="manual"`: arrows only move focus, Enter/Space selects), scroll buttons for an overflowing row (`List scrollButtons`, pointer only), link tabs (`List links` + `Tab href`, `renderLink` for routers: links in a `<nav>` rather than a tablist, current page gets `aria-current="page"`) |
| Selection | `Checkbox`, `CheckboxGroup`, `Radio`, `RadioGroup`, `Switch` | Styled native inputs, tri-state "select all" |
| Table | `DataTable` (+`ColumnsMenu`), `DataTableColumnsMenu`, `SelectionBar`, `Badge` | Sorting (FLIP), server-side sorting (`manualSort`), column visibility (`columnVisibility` + a "Columns" menu), column resizing (drag or keyboard; `onColumnSizeChange` fires once at the end), range selection, sticky columns, loading and empty states, count badge `max` ("99+") (see "Tables" below) |
| Form | `Field`, `Form`, `FormValidationContext`, `Input`, `Textarea`, `SearchInput`, `PasswordInput`, `NumberInput`, `Select`, `Fieldset`, `FormSection`, `SaveBar`, `useFormDirty`, `useFieldContext` | Native constraint validation, Field `validate`, server errors via `validationErrors` (see "Form validation" below), save bar (⌘S and the leave confirmation are on by default only for the docked bar; with `docked={false}` you turn them on), FormSection stacks based on its own width, `.form-row` (below), a SearchInput outside a Field is named "Search" in English (`LocaleProvider`), "검색" by default |
| Shell | `AppShell`, `Nav` (+`Brand`, `Search`, `List`, `Section`, `Item`, `Footer`, `RailToggle`), `PageHeader`, `Breadcrumb`, `PageTransition` | Collapsible rail (⌘\\ / Ctrl+\\, off with `shortcut={false}`), phone drawer, router-agnostic, Nav.Search ⌘K (off with `shortcut={false}`, for use alongside CommandPalette), PageHeader `level`, embedding in a page (`embedded`, `--shell-height`) |
| SplitView | `SplitView` (+`List`, `Pane`, `PaneHeader`, `PaneBody`, `PaneFooter`, `Status`), `useSplitView`, `useSplitViewNavigation` | Resizing (`onSizeCommit` fires once at the end), unsaved-changes confirmation, J/K navigation (also on a Korean keyboard layout; off with `shortcuts={false}`), full-screen sheet on phones (inside a frame, `sheet="never"` keeps it side by side). The list keeps 320px, but in frames narrower than 800px it keeps only 40% and the detail pane can take up to the remaining 60% (`minSize` yields within that too) |
| Combobox | `Combobox` | A list filtered as you type: one choice, or several (`multiple`: chosen items as removable chips, the list stays open while you pick, with `name` each value is submitted); option groups (`group`); matches Korean initial consonants (typing ㄱㅎ finds 김하늘) and syllables still being composed in the IME; async loading and empty results; free-form input (`allowCustom`) |
| CommandPalette | `CommandPalette`, types `CommandFilter`, `CommandSearchContext` | ⌘K/Ctrl+K modal (also a `trigger` button), groups, per-platform shortcuts, recent items (including items from subpages), search filter, closes on run. Subpages (`children`: a path chip and back button before the input; Backspace on an empty input or Esc goes back), custom scoring function (`filter`; `false` keeps the order you gave), controlled query (`search`, `onSearchChange`), loading row (`loading`, `loadingLabel`), async results (`onSearch(query, { page, signal })`: runs `searchDelay` after typing stops, a new search cancels the previous one, results come after the matching items) |
| TagInput | `TagInput` | Add with Enter, comma or paste; remove with Backspace; keyboard navigation between chips; no duplicates; suggestion list |
| DatePicker | `Calendar`, `DatePicker`, `DateRangePicker`, `parseISODate`, `toISODate`, `addDays`, `addMonths`, `todayISO` | ARIA date grid, ranges, min/max, disabled dates, `Intl` localization, typing YYYY-MM-DD directly (eight digits without hyphens work too), bottom sheet on phones, Calendar's default name "Choose a date" ("Choose a date range" for ranges) in English, "날짜 선택"/"기간 선택" by default |
| Drawer | `Drawer` (+`Header`, `Title`, `Description`, `Body`, `Footer`, `Close`) | Modal sheet from any of four sides (built on Dialog), sizes sm, md, lg, full, drag a bottom sheet to close |
| ContextMenu | `ContextMenu` (+`Item`, `Label`, `Separator`, `RadioGroup`, `RadioItem`, `CheckboxItem`, `Sub`, `SubTrigger`, `SubContent`) | Right click, long press, Shift+F10; opens at the pointer; flips at edges; checkbox items and submenus (the same parts as Menu) |
| HoverCard | `HoverCard` | Delayed preview card, stays open when you move onto it, opens on keyboard focus, ignores touch |
| Accordion | `Accordion` (+`Item`, `Trigger`, `Content`), `Disclosure` | Single or multiple open, ↑/↓ and Home/End, height animates from where it currently is, a CSS-only `<details name>` version |
| Avatar | `Avatar`, `AvatarGroup` | Initials when the image fails, sm, md, lg, xl, overlap and +N |
| Skeleton | `Skeleton` | text, rect, circle; Avatar sizes via `size` (sm, md, lg, xl); the shimmer is synchronized across the whole screen; stops under reduced motion |
| Progress | `Progress`, `Spinner` | Linear and circular (same `size` as Spinner), determinate and indeterminate, progressbar ARIA |
| Pagination | `Pagination`, `pageItems` | Ellipses, fixed number of slots, "3 / 18" on phones, link mode (`getHref`: with `onPageChange` as well, a plain click is handled by the app and only Ctrl/⌘ or middle click opens a new tab). `renderItem` always receives an `href`: even the disabled arrows at the ends get the current page's URL plus `aria-disabled="true"`, and clicks (middle click included) are blocked. So a router Link that requires `href` works as is: `({ href, ...props }) => <Link to={href} {...props} />` |
| EmptyState | `EmptyState` | Icon, title, description and action slots; the title as a heading element (`level`) |
| Slider | `Slider` | Built on native range, single and range, slides when you click the track, value bubble, tick marks, form submission |
| FileUpload | `FileUpload`, `acceptsFile`, `formatBytes` | Drop zone (click, keyboard, drag), type, size and count validation, file list (progress, error and retry slots) |
| Alert | `Alert` (+`Title`, `Description`, `Actions`) | In-page notice, neutral, info, success, warning, danger, an icon per tone (hide with `icon={null}`), action slot, dismiss (`onDismiss`), alert role only with `live`, heading level `level` |
| Card | `Card` (+`Header`, `Title`, `Description`, `Body`, `Footer`) | outline, elevated; padding none, sm, md, lg; works as a plain box too; `interactive` + `.card-link` makes the whole card a link |
| Separator | `Separator` | Horizontal or vertical 1px line (a `<span>`, so it fits inside a paragraph), decorative by default (`role="none"`), `role="separator"` with `decorative={false}` |
| Kbd | `Kbd` | Key-shaped `<kbd>`; `keys="Mod+K"` shows ⌘ on Mac and Ctrl elsewhere (server render shows Ctrl and corrects it afterwards); write the `+` key as `Mod++` |
| Link | CSS `.link` | Links in body text: accent color, underline offset, darkens on hover, keyboard focus ring (works on both `<a>` and `<button>`) |
| OtpInput | `OtpInput`, `cleanOtp` | Verification code boxes (a single native input: paste, SMS autofill via `one-time-code`, IME, form submission), digits or alphanumeric, normalizes full-width digits, masking, Field integration |
| RelativeTime | `RelativeTime`, `formatRelative`, `formatAbsolute` | "just now", "3 minutes ago", "yesterday" in a `<time>`, full date in the title, switches to a date past a threshold, one shared timer for updates, hydration-safe (`now`), `formatRelative` works on the server too |
| TopNav | `TopNav` (+`Brand`, `Links`, `Link`, `Group`, `Actions`) | Site top bar: sticks to the top (`--z-sticky`), background `--topnav-bg`, translucent blur once scrolled (`data-scrolled`: the page and the nearest scrolling ancestor, or `scrollTarget`), `aria-current` on the current link, a menu button + Drawer on narrow screens (same links; based on viewport width, or the bar's width with `collapseOn="container"`), grouped links as a Menu, router links (`renderLink`) |
| Footer | `Footer` (+`Columns`, `Column`, `Link`, `Bottom`) | `<footer>`, nav columns named by their headings, brand blurb (`.footer-brand`), bottom row (copyright, terms) |
| PricingTable | `PricingTable` (+`Plan`), `PricingPlan` | List of plan cards, included and excluded features, recommended badge, monthly/yearly switch (`billing`, `onBillingChange`), prices and buttons aligned across cards |
| Testimonial | `Testimonial` | Customer testimonial `figure` (quote, photo, name, role); several go in CSS `.testimonial-grid` |
| Reveal | `Reveal`, `useReveal` | Reveal on scroll: only content below the first screen is hidden, and it rises in once; children in sequence (`stagger`); simply visible without JS and under reduced motion |
| Landing blocks | CSS | `.container`, `.section`, `.hero`, `.feature-grid`, `.bento`, `.cta-band`, `.logo-cloud`, `.media`, `.table`, decorative backgrounds (see "Landing page blocks" above) |
| Stepper | `Stepper` (`steps` array) | `<ol>` + `aria-current="step"`, complete, current, upcoming and error states as off-screen words, horizontal and vertical, with `onValueChange` past steps become buttons (all steps with `linear={false}`), connectors fill in sequence, completion check marks draw in, a horizontal stepper narrower than 520px (container query) becomes "Step 2/4 · name" + a bar |
| Tag | `Tag`, `TagGroup` (+`Item`) | Same chip as TagInput, same tones as Badge, removable (×) and selectable (toggle button) chips. A TagGroup is one Tab stop as a grid: ←/→, ↑/↓, Home/End, Space/Enter to select (none, single, multiple), Delete/Backspace removes and moves focus to the next chip, removed chips fade out and the rest slide over |
| Stat | `Stat` (+`Label`, `Value`, `Delta`, `Help`, `Chart`), CSS `.stat-grid` | `<dl>` structure, the delta reads as an arrow and tone plus the word "increase" or "decrease" (`tone` says whether it's good or bad), a slot for a sparkline (`Stat.Chart`: 32px tall, below the value or beside it with `placement="end"`), `status` and `tone` add a coloured band on the start edge and a StatusDot before the label (the status word is read), `.stat-grid` fits as many columns as there is room for, with hairlines |
| AnimatedNumber | `AnimatedNumber` | `Intl.NumberFormat` (`locale`, `format`), each digit rolls (`roll`) or counts up (`count`), assistive technology and copying get only the final value, server render shows the final value (hydration matches), changes immediately under reduced motion |
| Listbox | `Listbox` | Always-open selection list (APG listbox), one Tab stop with roving focus, single (selection follows the arrows) or multiple (`selectionMode="multiple"`: Space toggles, Shift+arrows extend, Ctrl/⌘+A), Korean initial-consonant typeahead, the same options as Select (groups, descriptions, icons, disabled), horizontal (`orientation`), Field integration, form submission (`name`) and reset, the basis for transfer lists |
| Meter | `Meter`, `meterTone` | `role="meter"` + `aria-valuetext`, `low`, `high` and `optimum` (HTML `<meter>` rules) map to success, warning, danger; bar or circle (same shapes as Progress); name and value text; `meterTone` works on the server too |
| Clipboard | `CopyButton`, `CodeBlock`, `copyText`, CSS `.code` | Clipboard API (falls back to the copy command), the icon turns into a check and back, result or failure announced in a polite live region (the name stays the same), icon-only or text. The code block has a title, language, copy button in the corner, line numbers (not copied or selected), wrapping, `maxHeight`, dependency-free highlighting (tsx, ts, js, css, sh, json, html; colors are the block's `--code-*` variables: by default keywords and tags in the accent color, strings green, numbers orange, comments and attributes in the hint color, names in the text color; red is kept for errors; at least 4.5:1 against the block background in both themes), and becomes a named focusable region when it overflows. Inline code uses `.code` |
| Toggle | `Toggle`, `ToggleGroup` (+`Item`) | A button that stays pressed (`aria-pressed`), icon-only or text, md, sm, xs. Groups are single (the pressed background slides, `deselectable`) or multiple, one Tab stop with arrows (reversed in RTL) and Home/End, vertical, disabled items, with `name` it submits and resets with the form (`form` reaches an outer form; nothing is submitted when disabled) |
| Toolbar | `Toolbar` (+`Group`, `Separator`) | APG toolbar: one Tab stop; arrows and Home/End move between buttons, toggles, ToggleGroup items and menu triggers (remembering the last position); a text field passes focus on only once the caret reaches its end, and a select keeps its arrow keys; default name "Toolbar" in English, "도구 모음" by default; vertical |
| Tree | `Tree` | APG tree view, data-array API, open/close height continues, keys and Hangul-initial typeahead, none/single/multiple (Shift·Ctrl/⌘ ranges), tri-state checkboxes (branches follow children), lazy `loadChildren`, form `name` and reset |
| Menubar | `Menubar` (+`Menu`), `MenubarMenu` | A Menu per button, one Tab stop, ←/→ open the menu beside, the pointer switches menus while one is open |
| TableOfContents | `TableOfContents` | Given or collected headings, current entry following any scroll container (`aria-current`), gliding indicator, smooth scroll and focus on click |
| Cascader | `Cascader` | Multi-level select (columns side by side), path-array value, path search (Hangul initials), `changeOnSelect`, form `name`/reset/required, a step-by-step sheet on phones |
| BottomNav | `BottomNav` (+`Item`), `BottomNavItem` | Phone bottom tabs, gliding pill, badges, safe area, hide on scroll, router-agnostic (`href`, `renderLink`, `value`), `--bottomnav-space` (a docked SaveBar and the toasts stand above it) |
| Sortable | `Sortable` (+`Item`, `Handle`, `Group`), `arrayMove`, `moveBetween` | Dependency-free drag to reorder: vertical, horizontal, grid, grips, touch long-press, items step aside and land, edge auto-scroll, keyboard with live announcements, moves between lists |
| Transfer | `Transfer` | Move items between two lists, search on both sides (Hangul initials), tri-state select-all, counts, reorder the target (`sortable`), form `name` and reset |
| Tour | `Tour` | Step-by-step guide, gliding cut-out, bubble beside the target, scrolls off-screen targets in, modal or not, controlled `open` and `step` |
| Carousel | `Carousel` (+`Slide`) | Prev/next, dots and ←/→ over scroll snapping; several per view by its own width; horizontal or vertical; loop (wraps to the other end); a slide show that is off by default (pause button, pauses for pointer and focus, doesn't start under reduced motion); slides are groups named "3 of 8" |
| Timeline | `Timeline` (+`Item`) | An `<ol>` with dots, icons and tones; the line fills up to `active`, segment by segment; alternating sides (one side when narrow); pairs with RelativeTime; pending items |
| DataList | `DataList` (+`Item`) | Label–value (key–value) pairs in a `<dl>`; horizontal or vertical; columns that fold by its own width (container query); bordered; spans; an empty value shows "—" and reads "None" |
| Image | `Image`, `ImageGroup`, `Lightbox` | A ratio frame with a Skeleton placeholder, fallback and lazy loading; a full-screen viewer on Dialog (grows from the thumbnail, ←/→, zoom by buttons, wheel or pinch, drag to pan) |
| Rating | `Rating` | Stars made of native radios; halves; press again to clear; pointer preview; read-only; form submit and reset; Field |
| Highlight | `Highlight`, `highlightRanges` | `<mark>`, several words, case-insensitive, regex-safe, Hangul initials (Combobox's rules); `highlightRanges` runs on the server too |
| StatusDot | `StatusDot`, `statusTone`, `worstStatus`… | A status (operational, degraded, partial-outage, outage, maintenance, unknown) or tone dot with its word; sizes (sm is Badge's dot); shape and icon marks; a live pulse; shapes in forced colours |
| StatusStrip | `StatusStrip`, `summarizeStatus`, `uptimePercent`, `uptimeStatus`, `formatUptime` | A status page strip: worst-status summary, a row per service, daily or hourly uptime cells (named, tooltip, ←/→), folds when narrow, server-side aggregates |
| IncidentBanner | `IncidentBanner`, `incidentTone` | An incident band across the top: severity tone, status, affected services, start time, action; paged or stacked; fold and hide through callbacks; new notices announced (alert when critical); sticky; makes room above an AppShell (`--incidentbanner-height`) |
| Watermark | `Watermark` | Text or an image repeated at an angle; the token colour (light and dark); prints; clicks pass through; hidden from screen readers; optional protection (not security) |
| Marquee | `Marquee` | An endless band, horizontal or vertical, px/s speed, reversed in RTL, edge fade, paused by pointer, focus or its button; still and scrollable under reduced motion |
| TimePicker | `TimePicker`, `DateTimePicker`, `parseTime`, `formatTime`, `parseISOTime`, `timeSlots` | Type 930, 9:30, 9:30 pm directly; tidied to the locale's format on blur, a list at `step`-minute intervals, `Intl` hour cycle (override with `hourCycle`), min/max, `isTimeDisabled`, seconds. DateTimePicker holds a date and time as one value (YYYY-MM-DDTHH:mm); a half-filled pair marks the empty part invalid |
| TimeRangePicker | `TimeRangePicker`, `resolveTimeRange`, `formatTimeRange`, `shiftTimeRange`, `zoomTimeRange`, `parseRelative`, `defaultTimeRangePresets` | A dashboard's time range: relative expressions like `now-6h` and `now/d` or absolute times, quick ranges, recent ranges (the app stores them via `onRecentRangesChange`), a range calendar, ◀ ▶ and zoom out, local/UTC switch, min/max, errors for reversed ranges |
| Scheduler | `Scheduler` | Month, week, day and list views; multi-day events as one bar, "+N more" past `maxEvents`, overlapping events side by side, a now line. Select a range by click, drag or Enter (`onSelect`); drag to move or resize, or Alt+arrows (`onEventChange`, 15-minute snap); APG grid |
| ColorPicker | `ColorPicker` (+`Area`, `Slider`, `Field`, `Swatches`, `Swatch`), `ColorArea`, `ColorSlider`, `ColorSwatch`, `ColorSwatchPicker`, `ColorField`, `parseColor`, `formatColor`, `contrastRatio` | Saturation × brightness area (one Tab stop, arrows, Shift, PageUp/Down), hue and opacity sliders, suggested colors (radiogroup), hex/rgb()/hsl() input that tidies pasted CSS, format switch, keeps the hue through greys and black; the value is hex |
| Chart | `ChartBase`, `TimeSeriesChart`, `BarChart`, `DonutChart`, `useChart`, `ChartPath`, scale and unit helpers (`scaleTime`, `timeTicks`, `formatTimestamp`, `formatUnit`, `formatDuration`, …) | Time-series (line, area, stacked), bar (stacked, grouped, time axis) and donut charts on ChartBase: axes, legend, tooltip, crosshair, units, thresholds and bands, drag to select a range (`onRangeSelect`), `syncId`, keyboard, table view |
| Sparkline | `Sparkline` | Small trend lines (line, area, bar) for tables and Stat, with last, min and max marks |
| Heatmap | `Heatmap` | Row × time heatmaps (usage by host and hour), a colour legend, cell keyboard navigation, `onCellClick` |
| Gantt | `Gantt`, `expandRecurrence` | A schedule on a time axis: day and week views, maintenance windows, a now line, progress, milestones, recurring items, keyboard navigation and zoom |
| StageBar | `StageBar` | Each run's time by stage (waterfall or ratio); stages past their p95 are hatched, marked with an icon and named in text |
| QRCode | `QRCode`, `encodeQR`, `qrPath` | Dependency-free SVG QR codes, error-correction levels, a logo slot, loading and expired states with refresh |
| SignaturePad | `SignaturePad`, `signatureToSVG`, `signatureToSVGDataURL`, `signatureToPNGDataURL` | Hand-drawn signatures (width from pressure or speed), PNG and SVG data URLs, form `name` and required, a keyboard alternative (`alternative`) |
| AngleSlider | `AngleSlider` | An angle dial (APG slider, 1°, Shift 15°), marks with snapping, form `name`, Field |
| ButtonGroup | `ButtonGroup` | Attached button group (horizontal/vertical); passes size, variant and disabled to Button and IconButton |
| SplitButton | `SplitButton` | Primary action + Menu chevron, loading, menu-only disabled |
| Splitter | `Splitter` (+`Panel`), `SplitterPanel` | N-pane resizable layout (APG window splitter), min/max/collapse, double-click resets, `onSizesCommit` to persist, nesting, RTL |
| ScrollArea | `ScrollArea` | Overlay scrollbars over native scrolling (auto, always, scroll, hover), drag and track click, edge fades and shadows |
| Editable | `Editable` | Inline editing; Enter, Esc and click-outside; reverts on async save failure; multiline; Field validation and forms |
| VirtualList | `VirtualList`, `useVirtualizer` | Dependency-free virtualization, measured sizes with scroll anchoring, horizontal/RTL, `scrollToIndex`, start at bottom and follow, load more at either end |
| LogViewer | `LogViewer`, `useLogBuffer` | 100k+ line logs, streaming, line selection, in-pane find (regex), level and ANSI colours, follow, `role="log"` |
| ActivityFeed | `ActivityFeed` | Live activity timeline (WAI-ARIA feed), FLIP entry, holds position while reading + "N new events", day groups, virtualized |
| Chat | `MessageList`, `Message`, `MessageBubble`, `MessageAttachment`, `TypingIndicator`, `MessageDivider`, `Composer`, `StreamingText`, `messageGroups` | Chat parts: follow and prepend history, grouping, delivery states and retry, attachments, IME-safe composer, streaming text |
| RichTextEditor | `RichTextEditor`, `sanitizeHtml`, `safeHref`, `normalizeHref` | Formatting editor without execCommand (paragraphs, headings, lists, quote, code, links), allowlist sanitizing, own undo, Markdown input rules, IME-safe, forms and Field |
| Mentions | `Mentions`, `parseMentions` | @-mentions with suggestions at the caret, multiple prefixes, Korean initial-consonant filtering, async options, never opens mid-IME, forms and Field |
| Locale | `LocaleProvider`, `koMessages`, `enMessages`, types `Messages`, `PartialMessages` | The language of built-in text (Korean by default, English) and the default Intl locale, per-text overrides (see "Language" above) |
| Motion helpers | `reducedMotion`, `duration`, `easing` | Whether to reduce motion (the OS setting or `<html data-motion="reduce">`), the token durations and easings as values (callable on the server too) |

Subparts are available both through dot access (`Tabs.List`) and as named exports (`TabsList`, `MenuItem`, `NavItem`, `AccordionItem`, `PopoverClose`, `BreadcrumbItem`, `ContextMenuItem` and so on). In Next.js server components, use the named exports (dot access can't cross the client boundary). `"use client"` is only on modules that use React, so pure functions such as `formatBytes`, `pageItems`, `toISODate`, `parseISODate`, `addDays`, `addMonths` and `reducedMotion` can be called on the server too (`todayISO` follows the server's time zone, so call it in the browser).

Overlays (Dialog, Drawer, Popover, Menu, ContextMenu, Tooltip, HoverCard, CommandPalette) and input popups (Select, Combobox, DatePicker, DateRangePicker) all support both controlled and uncontrolled use via `open`, `defaultOpen` and `onOpenChange`. Dialog, Drawer, Popover, Menu and CommandPalette open without any state when given a `trigger` (an element or a render function).

- **Make the trigger a real button:** pass a `<button>` (or `Button`, `IconButton`) as `trigger`. The button handles the props it receives (`aria-expanded`, `aria-controls`, and `popovertarget` for Popover and Menu) as well as Enter, Space and focus, so with a `<div onClick>` or an `<a>` it won't open from the keyboard or popovertarget won't work. With a render function, spread the props you receive onto a button.
- **`dismissible={false}` with an uncontrolled `trigger`:** Dialog and Drawer then refuse Esc, backdrop clicks and the close button alike, so a dialog opened only through `trigger` without state has no way to close. Even when you only block closing while work is in progress, control it with `open` and `onOpenChange`, and set `open` to false when done.

Tooltip `content` is usually short text. A ReactNode is drawn in the bubble as is, and the anchor's description (aria-describedby) is the text of that content. So don't put icons without text or anything clickable in it (the bubble doesn't take focus). A tooltip controlled with `open` reports `onOpenChange(false)` when it hides on scroll, blur or Esc, and shows again if the parent keeps `open` as is.

### Form layout

- `FormSection` puts the title and description on the left and the fields on the right. It looks at its own width rather than the viewport's: when the content is narrower than about 650px (inside an AppShell, inside a dialog), the fields move below the title.
- `.form-row` puts several fields on one line. Fields sit side by side when each gets at least 160px, and wrap to the next line otherwise (`grid-template-columns: repeat(auto-fit, minmax(160px, 1fr))`, gaps of 20px and 16px). Example: `<div className="form-row"><Field label="City">…</Field><Field label="Postal code">…</Field></div>`.
- `SaveBar` docks to the bottom of the screen by default (`docked`), and only then are ⌘S/Ctrl+S and the confirmation before leaving (`warnOnUnload`) on by default. An in-place `docked={false}` bar has both off; turn them on with `shortcut` and `warnOnUnload`. Even with more than one docked bar, toasts appear above the highest one.

In forced colors mode (Windows High Contrast), edges, selection, current item and focus are drawn with system-color borders and Highlight.

### Tables: server-side sorting, column visibility, column sizes

```tsx
const [sort, setSort] = useState<SortState | null>(null);
const [visibility, setVisibility] = useState<ColumnVisibility>({ plan: false });
const [sizes, setSizes] = useState<ColumnSizes>(saved);
const columns: Column<Invoice>[] = [
  { key: "id", header: "Invoice no.", sticky: true, width: 136, resizable: true, minWidth: 112, hideable: false },
  { key: "customer", header: "Customer", sortable: true, resizable: true },
  { key: "amount", header: "Amount", sortable: true, align: "end", width: 128, resizable: true },
];

<DataTable.ColumnsMenu columns={columns} columnVisibility={visibility} onColumnVisibilityChange={setVisibility} />
<DataTable
  columns={columns} rows={page.rows} getRowId={(r) => r.id}
  manualSort sort={sort} onSortChange={(s) => { setSort(s); fetchPage(s, 1); }}
  columnVisibility={visibility}
  columnSizes={sizes} onColumnSizeChange={(next) => { setSizes(next); save(next); }}
/>
```

- **Server-side sorting (`manualSort`)**: the table doesn't re-sort the rows it receives. Clicking a header reports through `onSortChange` and only changes `aria-sort`. The app (server) does the sorting and paging and passes the result as `rows`. Rows whose order changed still slide into place. When it's off (the default), the table sorts by itself as before.
- **Column visibility (`columnVisibility`)**: columns set to `{ columnKey: false }` are removed from the header, rows, column frame, sticky offsets and cell navigation (sorting by a hidden column still works). `DataTable.ColumnsMenu` (named export `DataTableColumnsMenu`) is a "Columns" Menu that edits the same object. Each column gets a `Menu.CheckboxItem`, and the menu stays open after a choice. Columns with `hideable: false` and the last remaining column can't be turned off. The menu lives outside the table (in a toolbar), so the app holds the state and passes it to both. It accepts `trigger`, `label`, `heading` and Menu props.
- **Column sizes (`resizable`)**: a handle (`role="separator"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`) appears on the trailing edge of the header.
  - Drag: the handle follows the pointer.
  - Keyboard: ←/→ move 8px, 32px with Shift; Home/End go to `minWidth` (default 80) and `maxWidth` (default 960). On right-to-left pages the arrows are reversed.
  - Double click: fits the widest content among the visible cells. Esc during a drag reverts.
  - While dragging, only one CSS variable on the root (`--data-table-w<i>`) changes, so rows don't re-render. `onColumnSizeChange(sizes, key)` is called once at the end (on pointer release or key up).
  - Pass sizes with `columnSizes` (controlled) or `defaultColumnSizes` (uncontrolled). If a controlling app doesn't take the value, the table goes back to the original width.
  - Sticky columns can be resized too (the offsets of later sticky columns add the same variable and follow along). The handle is named `"‹column› column width"`; if the header isn't text, pass `label`, and change the wording with `resizeLabel`.
  - In cell navigation (`keyboardNavigation="cell"`), the handle is a widget inside the header cell. Enter it with F2 (or Enter on non-sortable columns), resize with the arrows, and leave with Esc. Enter on a sortable header still sorts.

### Form validation: `validate` and server errors

`Field validate` is a synchronous function that runs after the browser's constraint validation passes (required, type, pattern, the control's own checks). If it returns a message, the control becomes invalid (`setCustomValidity`) and the message shows at the same times (blur, submit) and in the same style as native errors: it's announced, the box shakes once, and on submit focus moves to the first invalid field. After that, it updates as you type. In `(value, values)`, `value` is what the control submits, and for controls that submit several values (TagInput, multiple Combobox) `values` contains them all.

`Form validationErrors` (or `FormValidationContext` wrapping some other form element) takes server errors in the shape `{ controlName: message | message[] }`. They show on the Field whose control has that name, like a submit error, and focus moves to the first one. The error clears once that value is edited, and shows again if the same error comes back after resubmitting. Until it's fixed, the field is invalid, so the form can't be resubmitted (trying moves focus to that field). The name is looked up from the `name` of the control inside the Field. If it's empty, give the Field a `name` for controls that don't render a named input (TagInput and others).

Resetting the form clears the errors shown on Fields (server errors included) and revalidates the restored values. The automatic reset React performs after a form action, however, keeps the server errors for that submission. Every control that holds a value resets by the same rule: uncontrolled ones go back to `defaultValue`, and with `value` the value at mount is reported through `onValueChange` (Combobox, TagInput, ToggleGroup, DatePicker and OtpInput included).

Both features hook into a separate hidden input owned by the Field (no name, not submitted), so controls that use `useFieldControl` (Input, Textarea, NumberInput, Select, Combobox, TagInput, DatePicker, OtpInput and others) work as they are.

With React 19 form actions (`useActionState`):

```tsx
"use client";
import { useActionState } from "react";
import { Button, Field, Form, Input, type ValidationErrors } from "@yakihyuk0728/stratum-ui";

type State = { errors?: ValidationErrors; values?: { email: string } };

async function invite(_: State, data: FormData): Promise<State> {
  const values = { email: String(data.get("email")) };
  const res = await fetch("/api/invites", { method: "POST", body: data });
  if (res.status === 422) return { errors: await res.json(), values }; // { email: "This address has already been invited." }
  return {};
}

export function InviteForm() {
  const [state, formAction, pending] = useActionState(invite, {});
  return (
    <Form action={formAction} validationErrors={state.errors}>
      <Field label="Email" required validate={(v) => (v.endsWith("@example.com") ? null : "Only company addresses can be invited.")}>
        <Input name="email" type="email" defaultValue={state.values?.email} />
      </Field>
      <Button type="submit" loading={pending}>Send invite</Button>
    </Form>
  );
}
```

- For a form passed through `action`, React resets uncontrolled fields to their defaults once the action finishes. That's why the submitted values come back in the state and go into `defaultValue`.
- To keep what was typed (for controls with their own state, such as Combobox and TagInput), call `e.preventDefault()` in `onSubmit` and then `startTransition(() => formAction(new FormData(e.currentTarget)))`. The "Server validation" example at the bottom of the playground's Form page works this way.
- While pending, turn on Button `loading` with `pending`. In a form with a save bar, SaveBar `onSave` does the same job.

## Tokens

The single source of the tokens is `scripts/tokens.mjs`. Running `npm run tokens` generates the files below (don't edit them by hand). At the end of `npm run build`, `scripts/bundle-css.mjs` flattens every `@import` in `src/css/stratum.css` into `dist/stratum.css` and copies `tokens.css` and `utilities.css` into `dist`. All of the package's CSS exports point at `dist`.
- `src/css/tokens.css`: `:root` variables
- `src/css/utilities.css`: utility classes
- `design/tokens.json`: Pencil variables

## Development

```bash
npm install
npx playwright install chromium webkit firefox   # once
npm run dev        # playground (Getting started, Theme, Utilities + a page per component; playground/pages/*.tsx are listed automatically)
npm test           # unit tests (Vitest + Testing Library)
npm run e2e        # browser tests (Playwright: Chromium, WebKit, Firefox; real input and mid-animation measurements)
npm run typecheck
npm run build      # dist/ (ESM + d.ts, "use client" only on component modules, stratum.css with @import flattened)
npm run check:pack # unpacks the published tarball into an empty project and checks Node import and nodenext type checking (after build)
npm run size       # compares the bundle size of importing just Button with the full bundle (after build)
```

- `dist` has one file per source module, so it tree-shakes (`Button` alone is about 0.5 kB min).
- Every component renders without errors under server rendering (`react-dom/server`) (`src/react/internal/ssr.test.tsx`).
- CI (`.github/workflows/ci.yml`): on every master push and PR, generated files match (diff after `npm run tokens`) → typecheck → test → build → check:pack → size. Browser tests (e2e: everything on Chromium, `@cross` tests on WebKit and Firefox) run only on PRs and manual runs. `scripts/ci-e2e.sh` pushes a branch and manually runs only the specs you pick (`--all` runs every test on all three engines).

- Contributor rules are in [CONVENTIONS.en.md](CONVENTIONS.en.md).
- The design lives in `design/stratum.pen` (Pencil). Per-component behavior spec prototypes are in `design/prototypes/*.html`.

## Known limitations

- DataTable has no column reordering, expandable rows or virtual scrolling yet (use `VirtualList` for long lists). RTL is supported with `dir="rtl"`.
- Real touch devices and screen reader output haven't been checked by hand. Only automated tests and axe checks have been run.
- WebKit and Firefox lack the `overlay` transition, so the React components (Dialog, Popover, Menu) hold on to the exit themselves to show it. CSS-only usage, closing through `<form method="dialog">`, and other popover-based parts (the Select list and so on) still disappear immediately. In these engines a closing Popover or Menu is briefly drawn outside the top layer, and the backdrop of phone sheets is replaced with a shadow.
- The CSS-only `<details name>` Accordion animates its height only in Chromium. In WebKit and Firefox it opens and closes immediately.
- Utilities have no arbitrary values or state variants (`hover:` etc.), and responsive prefixes exist only for layout utilities.
- The 900px breakpoint of AppShell (drawer) and SplitView (sheet) and the 760px breakpoint for FormSection spacing are viewport widths. Use `embedded` for a shell embedded in a page and `sheet="never"` for a SplitView inside a frame.
- `data-theme` only works on `<html>`. To show a single area in a different theme you can set `color-scheme: dark` on that element (as in the preview on the playground's "Theme" page), but the Toaster, which attaches to body, won't follow it.

## License

[Apache-2.0](LICENSE)
