import { useState } from "react";
import { Avatar, Button, Field, Mentions, parseMentions, type MentionOption } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const people = (): MentionOption[] => [
  { value: tr("김하나", "Hana"), description: tr("디자인", "Design"), avatar: <Avatar name={tr("김하나", "Hana Kim")} size="sm" /> },
  { value: tr("이도윤", "Doyun"), description: tr("프론트엔드", "Frontend"), avatar: <Avatar name={tr("이도윤", "Doyun Lee")} size="sm" /> },
  { value: tr("박서준", "Seojun"), description: tr("백엔드", "Backend"), avatar: <Avatar name={tr("박서준", "Seojun Park")} size="sm" /> },
  { value: tr("최유나", "Yuna"), description: "QA", avatar: <Avatar name={tr("최유나", "Yuna Choi")} size="sm" /> },
];
const channels = (): MentionOption[] => [{ value: tr("디자인", "design") }, { value: tr("배포", "release") }, { value: tr("공지", "announcements") }];

const controls = {
  prefixes: ctl.radio("prefix", ["@", "@ #"], "@", { description: tr("@는 사람, #는 채널.", "@ for people, # for channels.") }),
  split: ctl.radio("split", ["space", "none"], "space", { description: tr("넣은 뒤 붙는 글자.", "What follows an inserted mention.") }),
  emptyLabel: ctl.bool("emptyLabel", true, { description: tr("맞는 게 없을 때 안내(끄면 목록이 닫힘).", "A note when nothing matches (off: the list closes).") }),
  disabled: ctl.bool("disabled", false),
  rtl: rtlControl,
};

function directoryLoad(query: string, _trigger: string, signal: AbortSignal) {
  const all = Array.from({ length: 40 }, (_, i) => {
    const name = tr(["김", "이", "박", "최", "정"][i % 5]! + ["하나", "도윤", "서준", "유나", "민재", "지우", "하준", "서윤"][i % 8]!, ["Hana", "Doyun", "Seojun", "Yuna", "Minjae", "Jiwoo", "Hajun", "Seoyun"][i % 8]! + ` ${i}`);
    return { value: name, description: tr(["영업", "재무", "디자인", "개발"][i % 4]!, ["Sales", "Finance", "Design", "Engineering"][i % 4]!) };
  });
  return new Promise<MentionOption[]>((resolve, reject) => {
    const t = setTimeout(() => resolve(all.filter((p) => p.value.toLowerCase().includes(query.toLowerCase())).slice(0, 8)), 500);
    signal.addEventListener("abort", () => (clearTimeout(t), reject(new DOMException("aborted", "AbortError"))));
  });
}

function Notify() {
  const [text, setText] = useState(tr("@김하나 ", "@Hana "));
  const names = [...new Set(parseMentions(text).map((m) => m.value))];
  return (
    <div className="grid w-full max-w-md gap-2">
      <Mentions aria-label={tr("공지", "Announcement")} options={people()} value={text} onValueChange={setText} minRows={2} />
      <p className="text-sm text-text-hint">{tr("알림 받을 사람", "Will be notified")}: {names.join(", ") || "—"}</p>
    </div>
  );
}

export default function MentionsPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr(
          "@를 쓰면 캐럿 자리에 제안이 열리고, 이름을 쓸수록 좁혀집니다(초성도: @ㄱㅎ). ↑↓로 고르고 Enter나 Tab으로 넣고, Esc로 닫습니다. 한글을 조합하는 동안에는 열리지 않고 키도 가로채지 않습니다.",
          "Type @ and suggestions open at the caret, narrowing as you type (Korean initials too). ↑↓ choose, Enter or Tab insert, Escape closes. Nothing opens or takes keys while an IME is composing.",
        )}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <div className="w-full max-w-md">
              <Mentions
                aria-label={tr("댓글", "Comment")}
                prefix={v.prefixes === "@" ? "@" : ["@", "#"]}
                options={v.prefixes === "@" ? people() : { "@": people(), "#": channels() }}
                split={v.split === "space" ? " " : ""}
                emptyLabel={v.emptyLabel ? undefined : null}
                disabled={v.disabled}
                placeholder={tr("@로 동료를 부르세요", "Mention a teammate with @")}
                minRows={3}
              />
            </div>
          </Dir>
        )}
        code={(v) => snippet(["Mentions"], dirCode(v.rtl, jsx("Mentions", {
          "aria-label": tr("댓글", "Comment"),
          prefix: v.prefixes === "@" ? undefined : raw('["@", "#"]'),
          options: v.prefixes === "@" ? raw("people") : raw('{ "@": people, "#": channels }'),
          split: v.split === "space" ? undefined : "",
          emptyLabel: v.emptyLabel ? undefined : raw("null"),
          disabled: unless(v.disabled, false),
        })))}
      />

      <Examples>
        <Example
          title={tr("서버에서 찾기", "Searching a server")}
          description={tr("loadOptions는 잠깐 멈춘 뒤에 불리고, 새 글자가 오면 앞 요청은 AbortSignal로 끊깁니다. 기다리는 동안 '찾는 중…'이 보입니다.", "loadOptions runs after a short pause in typing; a newer query aborts the older one through its AbortSignal. A loading row shows meanwhile.")}
          code={`<Mentions
  aria-label="${tr("받는 사람", "Recipients")}"
  loadOptions={(query, trigger, signal) =>
    fetch(\`/api/people?q=\${encodeURIComponent(query)}\`, { signal }).then((r) => r.json())
  }
/>`}
        >
          <div className="w-full max-w-md">
            <Mentions aria-label={tr("받는 사람", "Recipients")} loadOptions={directoryLoad} placeholder={tr("@김, @디자인…", "@Ha, @Design…")} minRows={2} />
          </div>
        </Example>

        <Example
          title={tr("멘션 읽어 내기", "Reading the mentions back")}
          description={tr("값은 평범한 글입니다. parseMentions로 언급된 사람을 꺼내 알림을 보냅니다(메일 주소의 @는 세지 않습니다).", "The value is plain text. parseMentions reads out who was mentioned, to notify them (an email's @ doesn't count).")}
          code={`const names = parseMentions(text).map((m) => m.value);`}
        >
          <Notify />
        </Example>

        <Example
          title={tr("Field와 폼", "In a Field and a form")}
          description={tr("Field의 레이블·설명·오류를 받고, name으로 보내지고, 폼을 초기화하면 처음 글로 돌아갑니다. Textarea의 limit·minRows도 그대로.", "It takes a Field's label, description and error, submits under name, and goes back to its first text on reset. Textarea's limit and minRows work too.")}
          code={`<Field label="${tr("설명", "Description")}" required>
  <Mentions name="desc" options={people} limit={140} />
</Field>`}
        >
          <form className="grid w-full max-w-md gap-3" onSubmit={(e) => e.preventDefault()}>
            <Field label={tr("설명", "Description")} required>
              <Mentions name="desc" options={people()} limit={140} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="reset" variant="transparent">{tr("처음으로", "Reset")}</Button>
              <Button type="submit" variant="primary">{tr("만들기", "Create")}</Button>
            </div>
          </form>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Mentions"
          note={tr("나머지 속성은 Textarea로 갑니다(minRows·maxRows·limit·name·required…). 텍스트 상자는 role=\"textbox\"에 aria-autocomplete=\"list\"·aria-activedescendant로 목록을 가리킵니다(textarea에는 combobox 역할을 줄 수 없습니다).", "Other props go to the Textarea (minRows, maxRows, limit, name, required…). The text box keeps role=\"textbox\" and points at the list with aria-autocomplete=\"list\" and aria-activedescendant (a textarea can't take the combobox role).")}
          rows={[
            { name: "value · defaultValue · onValueChange", type: "string", description: tr("평범한 글(제어/비제어).", "Plain text (controlled or not).") },
            { name: "options", type: "MentionOption[] | Record<prefix, MentionOption[]>", description: tr("제안. 접두어마다 따로 줄 수 있습니다.", "The suggestions; a list per prefix if you like.") },
            { name: "prefix", type: "string | string[]", default: '"@"', description: tr("제안을 여는 글자.", "What opens the suggestions.") },
            { name: "split", type: "string", default: '" "', description: tr("넣은 멘션 뒤에 붙는 글자.", "Put after an inserted mention.") },
            { name: "filter", type: "(option, query, prefix) => boolean | false", description: tr("기본은 포함·초성 검색. false면 거르지 않음.", "Default: contains, Korean initials too. false keeps all.") },
            { name: "loadOptions · loadDelay", type: "(query, prefix, signal) => Promise<MentionOption[]> · number", default: "— · 200", description: tr("서버 제안. 멈춘 뒤 부르고 앞 요청은 끊습니다.", "Server suggestions, after a pause; older requests aborted.") },
            { name: "onSearch · loading", type: "(query, prefix) => void · boolean", description: tr("직접 불러오는 앱용: 질의가 바뀔 때, 불러오는 중 표시.", "For apps that load options themselves: the query changed; show loading.") },
            { name: "onSelect", type: "(option, prefix) => void", description: tr("제안을 넣은 뒤.", "After a suggestion is inserted.") },
            { name: "emptyLabel · loadingLabel · listLabel", type: "ReactNode · ReactNode · string", description: tr("빈 결과 안내(null이면 닫힘), 불러오는 중, 목록 이름.", "The empty note (null closes instead), the loading row, the list's name.") },
            { name: "containerClassName · containerStyle", type: "string · CSSProperties", description: tr("textarea와 목록을 감싼 상자.", "The box around the textarea and the list.") },
          ]}
        />
        <PropsTable
          title="MentionOption"
          rows={[
            { name: "value", type: "string", description: tr("넣을 글(@ 뒤).", "What is inserted (after the prefix).") },
            { name: "label · textValue", type: "ReactNode · string", description: tr("목록에 보이는 것과 거르기에 쓰는 글.", "What the list shows, and the text the filter reads.") },
            { name: "description · avatar", type: "ReactNode", description: tr("둘째 줄과 앞 그림.", "A second line and a leading picture.") },
            { name: "disabled · group", type: "boolean · string", description: tr("고를 수 없음, 묶음 제목.", "Not choosable; a group heading.") },
          ]}
        />
        <PropsTable
          title="parseMentions"
          rows={[
            { name: "parseMentions(text, prefix?)", type: "→ { trigger, value, start, end }[]", description: tr("글 속 멘션 모두(단어 처음의 접두어만, 끝 구두점 제외).", "Every mention in a text (a prefix at a word's start; trailing punctuation left out).") },
          ]}
        />
      </Props>
    </>
  );
}
