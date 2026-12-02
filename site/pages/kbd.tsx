import { Kbd, Separator } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const controls = {
  mode: ctl.radio(tr("형태", "Form"), [{ value: "keys", label: tr("keys (조합)", "keys (combo)") }, { value: "single", label: tr("children (키 하나)", "children (one key)") }], "keys"),
  keys: ctl.select("keys", ["Mod+K", "Mod+Shift+N", "Mod+S", "Alt+T", "Mod+Enter", "Shift+F10", "Ctrl+Backspace"], "Mod+K", { when: (v) => v.mode === "keys" }),
  single: ctl.text("children", "Esc", { when: (v) => v.mode === "single" }),
  inText: ctl.bool(tr("문장 안에 두기", "Inside a sentence")),
};

const shortcuts = [
  { label: tr("명령 팔레트", "Command palette"), keys: "Mod+K" },
  { label: tr("새 문서", "New document"), keys: "Mod+Shift+N" },
  { label: tr("저장", "Save"), keys: "Mod+S" },
  { label: tr("댓글 보내기", "Send comment"), keys: "Mod+Enter" },
  { label: tr("최근 알림으로 이동", "Go to latest notification"), keys: "Alt+T" },
];

const DROP = tr("파일을 끌어 놓거나", "Drop a file or press");
const PASTE = tr("로 붙여 넣으세요", "to paste");
const CANCEL = tr("취소", "Cancel");

export default function KbdPage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => {
          const kbd = v.mode === "keys" ? <Kbd keys={v.keys} /> : <Kbd>{v.single}</Kbd>;
          return v.inText
            ? <p className="max-w-sm text-sm">{tr(<>어디서든 {kbd}를 누르면 바로 실행합니다.</>, <>Press {kbd} anywhere to run it.</>)}</p>
            : kbd;
        }}
        code={(v) => {
          const kbd = v.mode === "keys" ? jsx("Kbd", { keys: v.keys }) : jsx("Kbd", {}, v.single);
          return snippet(["Kbd"], v.inText ? jsx("p", {}, tr(`어디서든 ${kbd}를 누르면 바로 실행합니다.`, `Press ${kbd} anywhere to run it.`)) : kbd);
        }}
      />

      <Examples>
        <Example
          title={tr("단축키 목록", "Shortcut list")}
          description={tr("Mod는 Mac에서 ⌘, 그 밖에서는 Ctrl입니다.", "Mod is ⌘ on Mac and Ctrl elsewhere.")}
          code={`<dl className="grid w-full max-w-sm gap-2">
  {shortcuts.map((s) => (
    <div key={s.keys} className="flex items-center justify-between gap-4">
      <dt className="text-sm">{s.label}</dt>
      <dd><Kbd keys={s.keys} /></dd>
    </div>
  ))}
</dl>`}
        >
          <dl className="grid w-full max-w-sm gap-2">
            {shortcuts.map((s) => (
              <div key={s.keys} className="flex items-center justify-between gap-4">
                <dt className="text-sm">{s.label}</dt>
                <dd><Kbd keys={s.keys} /></dd>
              </div>
            ))}
          </dl>
        </Example>

        <Example
          title={tr("빈 상태의 힌트", "An empty-state hint")}
          description={tr("키 하나는 children으로 씁니다.", "A single key goes in as children.")}
          code={`<div className="flex flex-wrap items-center gap-2 text-sm text-text-hint">
  <span>${DROP}</span>
  <Kbd keys="Mod+V" />
  <span>${PASTE}</span>
  <Separator orientation="vertical" />
  <span>${CANCEL}</span>
  <Kbd>Esc</Kbd>
</div>`}
        >
          <div className="flex flex-wrap items-center gap-2 text-sm text-text-hint">
            <span>{DROP}</span>
            <Kbd keys="Mod+V" />
            <span>{PASTE}</span>
            <Separator orientation="vertical" />
            <span>{CANCEL}</span>
            <Kbd>Esc</Kbd>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Kbd"
          note={tr("네이티브 <kbd>의 속성을 받습니다.", "Takes native <kbd> attributes.")}
          rows={[
            { name: "keys", type: "string", description: tr("\"Mod+K\"처럼 +로 이은 조합. Mod는 Mac에서 ⌘. SSR에서는 Ctrl로 그린 뒤 브라우저에서 고칩니다.", "A combo joined with +, like \"Mod+K\". Mod is ⌘ on Mac. SSR renders Ctrl, then the browser corrects it.") },
            { name: "children", type: "ReactNode", description: tr("keys가 없을 때 캡 하나에 들어갈 내용.", "The content of a single keycap, when there are no keys.") },
          ]}
        />
      </Props>
    </>
  );
}
