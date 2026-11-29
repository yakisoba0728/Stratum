import { Kbd, Separator } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const controls = {
  mode: ctl.radio("형태", [{ value: "keys", label: "keys (조합)" }, { value: "single", label: "children (키 하나)" }], "keys"),
  keys: ctl.select("keys", ["Mod+K", "Mod+Shift+N", "Mod+S", "Alt+T", "Mod+Enter", "Shift+F10", "Ctrl+Backspace"], "Mod+K", { when: (v) => v.mode === "keys" }),
  single: ctl.text("children", "Esc", { when: (v) => v.mode === "single" }),
  inText: ctl.bool("문장 안에 두기"),
};

const shortcuts = [
  { label: "명령 팔레트", keys: "Mod+K" },
  { label: "새 문서", keys: "Mod+Shift+N" },
  { label: "저장", keys: "Mod+S" },
  { label: "댓글 보내기", keys: "Mod+Enter" },
  { label: "최근 알림으로 이동", keys: "Alt+T" },
];

export default function KbdPage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => {
          const kbd = v.mode === "keys" ? <Kbd keys={v.keys} /> : <Kbd>{v.single}</Kbd>;
          return v.inText ? <p className="max-w-sm text-sm">어디서든 {kbd}를 누르면 바로 실행합니다.</p> : kbd;
        }}
        code={(v) => {
          const kbd = v.mode === "keys" ? jsx("Kbd", { keys: v.keys }) : jsx("Kbd", {}, v.single);
          return snippet(["Kbd"], v.inText ? jsx("p", {}, `어디서든 ${kbd}를 누르면 바로 실행합니다.`) : kbd);
        }}
      />

      <Examples>
        <Example
          title="단축키 목록"
          description="Mod는 Mac에서 ⌘, 그 밖에서 Ctrl로 그립니다. Mac에서는 Shift·Alt·Enter도 ⇧·⌥·↵ 기호가 됩니다."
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
          title="빈 상태의 힌트"
          description="키 하나는 children으로 씁니다. 조합 안의 키는 바깥 <kbd> 안에 키마다 <kbd>로 들어갑니다(HTML의 중첩 방식)."
          code={`<div className="flex flex-wrap items-center gap-2 text-sm text-text-hint">
  <span>파일을 끌어 놓거나</span>
  <Kbd keys="Mod+V" />
  <span>로 붙여 넣으세요</span>
  <Separator orientation="vertical" />
  <span>취소</span>
  <Kbd>Esc</Kbd>
</div>`}
        >
          <div className="flex flex-wrap items-center gap-2 text-sm text-text-hint">
            <span>파일을 끌어 놓거나</span>
            <Kbd keys="Mod+V" />
            <span>로 붙여 넣으세요</span>
            <Separator orientation="vertical" />
            <span>취소</span>
            <Kbd>Esc</Kbd>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Kbd"
          note="네이티브 <kbd>의 속성을 받습니다."
          rows={[
            { name: "keys", type: "string", description: "\"Mod+K\"처럼 +로 이은 조합. 키마다 캡 하나. Mod는 Mac에서 ⌘, 그 밖에서 Ctrl. 서버와 하이드레이션 렌더는 Ctrl로 그리고 브라우저에서 고칩니다." },
            { name: "children", type: "ReactNode", description: "keys가 없을 때 캡 하나에 들어갈 내용." },
          ]}
        />
      </Props>
    </>
  );
}
