import { Button, IconButton, Kbd, Menu, reducedMotion } from "@yakihyuk0728/stratum-ui";
import { I } from "./icons";
import { LANG, LANGS, setLang, tr, type Lang } from "./i18n";
import { setTheme, useTheme, type Theme } from "./router";
import { version } from "../../package.json";

// Parts of the site's frame shared by the landing page (TopNav) and the docs (AppShell): the theme menu and the search
// button that opens the command palette.

/** The package's own version, so the site never lags a release. */
export const VERSION: string = version;
export const REPO = "https://github.com/yakisoba0728/Stratum";
export const NPM = "https://www.npmjs.com/package/@yakihyuk0728/stratum-ui";
export const INSTALL = "npm i @yakihyuk0728/stratum-ui";

/** A section of the landing page: a hash that keeps the home route (#/) and names the section's id after it. */
export const section = (id: string) => `#/#${id}`;
/** The section id in the hash ("start" for #/#start), if any. */
export const sectionInHash = () => location.hash.split("#")[2] ?? "";
/** Goes to a landing page section: by the hash (the home page scrolls to it), or straight there when it is already the hash. */
export function goToSection(id: string) {
  if (location.hash === section(id)) document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  else location.hash = section(id);
}
export const START = section("start");
export const goToStart = () => goToSection("start");

export const THEMES: { value: Theme; label: string; icon: typeof I.sun }[] = [
  { value: "light", label: tr("라이트", "Light"), icon: I.sun },
  { value: "dark", label: tr("다크", "Dark"), icon: I.moon },
  { value: "system", label: tr("시스템 설정", "System"), icon: I.monitor },
];

export function ThemeMenu({ size }: { size?: "md" | "sm" }) {
  const theme = useTheme();
  const current = THEMES.find((t) => t.value === theme)!;
  return (
    <Menu align="end" trigger={<IconButton size={size} label={`${tr("테마", "Theme")}: ${current.label}`} icon={current.icon} />}>
      <Menu.Label>{tr("테마", "Theme")}</Menu.Label>
      <Menu.RadioGroup value={theme} onValueChange={(v) => setTheme(v as Theme)}>
        {THEMES.map((t) => <Menu.RadioItem key={t.value} value={t.value} icon={t.icon}>{t.label}</Menu.RadioItem>)}
      </Menu.RadioGroup>
    </Menu>
  );
}

/** The language menu: 한국어 / English. Choosing one reloads the page in it (lib/i18n.ts). */
export function LangMenu({ size }: { size?: "md" | "sm" }) {
  return (
    <Menu align="end" trigger={<IconButton size={size} label={tr("언어: 한국어", "Language: English")} icon={I.globe} />}>
      <Menu.Label>{tr("언어", "Language")}</Menu.Label>
      <Menu.RadioGroup value={LANG} onValueChange={(v) => v !== LANG && setLang(v as Lang)}>
        {LANGS.map((l) => <Menu.RadioItem key={l.value} value={l.value} lang={l.value}>{l.label}</Menu.RadioItem>)}
      </Menu.RadioGroup>
    </Menu>
  );
}

/** The "search" button: opens the command palette (⌘K / Ctrl+K opens it from anywhere too). On a phone only the icon. */
export function SearchButton({ onOpen, label = tr("컴포넌트 검색", "Search components") }: { onOpen: () => void; label?: string }) {
  return (
    <Button
      variant="secondary"
      size="sm"
      icon={I.search}
      onClick={onOpen}
      aria-label={label}
      aria-keyshortcuts="Meta+K Control+K"
      className="site-search"
    >
      <span className="max-sm:hidden">{label}</span>
      <Kbd keys="Mod+K" className="max-sm:hidden" />
    </Button>
  );
}
