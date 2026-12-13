import { useState } from "react";
import { Splitter } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const controls = {
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal"),
  panels: ctl.radio(tr("칸 수", "Panels"), ["2", "3"], "3"),
  collapsible: ctl.bool(tr("첫 칸 접기", "First collapsible"), true, { description: tr("최솟값의 절반 아래로 끌거나 Enter를 누르면 접힙니다.", "Drag below half its minimum, or press Enter, to collapse it.") }),
  rtl: rtlControl,
};

const NAMES = tr(["폴더", "목록", "본문"], ["Folders", "List", "Message"]);

function Pane({ children }: { children: string }) {
  return <div className="grid h-full place-items-center p-4 text-sm text-text-hint">{children}</div>;
}

function Saved() {
  const [sizes, setSizes] = useState<number[]>([30, 70]);
  return (
    <div className="grid w-full gap-2">
      <div className="h-48 overflow-hidden rounded-lg ring">
        <Splitter defaultSizes={[30, 70]} onSizesCommit={setSizes}>
          <Splitter.Panel label={tr("탐색기", "Explorer")} minSize={20}><Pane>{tr("탐색기", "Explorer")}</Pane></Splitter.Panel>
          <Splitter.Panel minSize={30}><Pane>{tr("편집기", "Editor")}</Pane></Splitter.Panel>
        </Splitter>
      </div>
      <p className="font-mono text-sm text-text-hint">onSizesCommit → [{sizes.join(", ")}]</p>
    </div>
  );
}

export default function SplitterPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr(
          "칸 사이 손잡이(APG window splitter)로 크기를 바꿉니다. 손잡이에서 화살표(Shift는 다섯 배), Home·End, Enter로 접기·펴기, 두 번 눌러 기본값.",
          "Resize with the handles between panels (an APG window splitter). On a handle: arrow keys (Shift for five times as far), Home and End, Enter to collapse and restore, double-click for the defaults.",
        )}
        render={(v) => {
          const n = Number(v.panels);
          return (
            <Dir rtl={v.rtl}>
              <div className="h-64 w-full overflow-hidden rounded-lg bg-surface ring">
                <Splitter key={`${v.panels}${v.orientation}${v.collapsible}`} orientation={v.orientation}>
                  {NAMES.slice(0, n).map((name, i) => (
                    <Splitter.Panel key={name} label={name} defaultSize={i === 0 ? 25 : undefined} minSize={i === 0 ? 15 : 20} collapsible={i === 0 && v.collapsible}>
                      <Pane>{name}</Pane>
                    </Splitter.Panel>
                  ))}
                </Splitter>
              </div>
            </Dir>
          );
        }}
        code={(v) => snippet(["Splitter"], dirCode(v.rtl, jsx("Splitter", { orientation: unless(v.orientation, "horizontal") },
          NAMES.slice(0, Number(v.panels)).map((name, i) => jsx("Splitter.Panel", {
            label: name, defaultSize: i === 0 ? 25 : undefined, minSize: i === 0 ? 15 : 20, collapsible: i === 0 && v.collapsible,
          }, "…")))))}
      />

      <Examples>
        <Example
          title={tr("크기 저장", "Saving the sizes")}
          description={tr("onSizesChange는 움직이는 동안 계속, onSizesCommit은 끝날 때 한 번입니다. 저장한 값을 defaultSizes로 돌려주세요.", "onSizesChange fires all along; onSizesCommit once at the end. Hand the saved value back as defaultSizes.")}
          stage="fill"
          code={`const saved = JSON.parse(localStorage.getItem("layout") ?? "null");

<Splitter
  defaultSizes={saved ?? [30, 70]}
  onSizesCommit={(sizes) => localStorage.setItem("layout", JSON.stringify(sizes))}
>
  <Splitter.Panel label="${tr("탐색기", "Explorer")}" minSize={20}>…</Splitter.Panel>
  <Splitter.Panel minSize={30}>…</Splitter.Panel>
</Splitter>`}
        >
          <Saved />
        </Example>

        <Example
          title={tr("중첩", "Nested")}
          description={tr("칸 안에 Splitter를 또 두면 됩니다. 세로 틀의 손잡이는 ↑ ↓로 움직입니다.", "Put a Splitter in a panel. A vertical frame's handles move with ↑ ↓.")}
          stage="fill"
          code={`<Splitter>
  <Splitter.Panel label="${tr("파일", "Files")}" defaultSize={25}>…</Splitter.Panel>
  <Splitter.Panel>
    <Splitter orientation="vertical">
      <Splitter.Panel label="${tr("편집기", "Editor")}" defaultSize={70}>…</Splitter.Panel>
      <Splitter.Panel minSize={10} collapsible>…</Splitter.Panel>
    </Splitter>
  </Splitter.Panel>
</Splitter>`}
        >
          <div className="h-64 w-full overflow-hidden rounded-lg bg-surface ring">
            <Splitter>
              <Splitter.Panel label={tr("파일", "Files")} defaultSize={25} minSize={15}><Pane>{tr("파일", "Files")}</Pane></Splitter.Panel>
              <Splitter.Panel>
                <Splitter orientation="vertical">
                  <Splitter.Panel label={tr("편집기", "Editor")} defaultSize={70} minSize={30}><Pane>{tr("편집기", "Editor")}</Pane></Splitter.Panel>
                  <Splitter.Panel minSize={10} collapsible><Pane>{tr("터미널", "Terminal")}</Pane></Splitter.Panel>
                </Splitter>
              </Splitter.Panel>
            </Splitter>
          </div>
        </Example>
      </Examples>

      <Props
        description={tr(
          "목록과 상세를 나란히 두는 화면이면 SplitView가 더 맞습니다(시트, 이전·다음, 저장 확인까지 있음). Splitter는 일반 칸 나누기입니다.",
          "For a list beside its detail, SplitView fits better (phone sheet, previous and next, unsaved-change guard). Splitter is the general frame.",
        )}
      >
        <PropsTable
          title="Splitter"
          note={tr("크기는 손잡이를 뺀 공간의 백분율이라 서버에서도 같은 모양으로 그려집니다. 부모(또는 Splitter)에 높이를 주세요.", "Sizes are percentages of the room the handles leave, so the server renders the same layout. Give the parent (or the Splitter) a height.")}
          rows={[
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: tr("나란히(가로) 또는 쌓아서(세로).", "Side by side, or stacked.") },
            { name: "sizes", type: "number[]", description: tr("칸별 크기(%) — 제어.", "Each panel's size in % (controlled).") },
            { name: "defaultSizes", type: "number[]", description: tr("처음 크기(저장해 둔 값). 없으면 칸의 defaultSize.", "Starting sizes (saved ones); else each panel's defaultSize.") },
            { name: "onSizesChange", type: "(sizes: number[]) => void", description: tr("움직이는 동안 매번.", "On every change while moving.") },
            { name: "onSizesCommit", type: "(sizes: number[]) => void", description: tr("끝날 때 한 번(놓을 때, 키를 뗄 때, 두 번 눌렀을 때).", "Once at the end (pointer up, key up, double-click).") },
            { name: "keyboardStep", type: "number", default: "2", description: tr("화살표 한 번의 이동(%). Shift는 다섯 배.", "One arrow key's step in %. Shift: five times.") },
          ]}
        />
        <PropsTable
          title="Splitter.Panel"
          note={tr("나머지 속성은 칸의 <div>로 갑니다. SplitterPanel로도 가져올 수 있습니다.", "Other props go to the panel's <div>. Also exported as SplitterPanel.")}
          rows={[
            { name: "defaultSize", type: "number", description: tr("처음 크기(%). 없는 칸끼리 나머지를 나눕니다.", "Starting size in %. Panels without one share the rest.") },
            { name: "minSize · maxSize", type: "number", default: "0 · 100", description: tr("가장 작은·큰 크기(%).", "Smallest and largest size in %.") },
            { name: "collapsible", type: "boolean", default: "false", description: tr("최솟값 절반 아래로 끌거나 Enter로 접힙니다.", "Collapses below half its minimum, or on Enter.") },
            { name: "collapsedSize", type: "number", default: "0", description: tr("접혔을 때 크기(%). 0이면 안 보이고 inert.", "Size while collapsed (%). At 0 it is gone and inert.") },
            { name: "label", type: "string", default: tr('"크기 조절"', '"Resize"'), description: tr("칸 이름. 뒤 손잡이의 이름이 됩니다.", "The panel's name; it names the handle after it.") },
            { name: "onCollapsedChange", type: "(collapsed: boolean) => void", description: tr("접히거나 펴질 때.", "When it collapses or comes back.") },
          ]}
        />
      </Props>
    </>
  );
}
