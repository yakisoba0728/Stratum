import { useRef, useState } from "react";
import {
  Checkbox, Field, Fieldset, FormSection, Input, NumberInput, SaveBar, Select, Switch, Textarea, toast, useFormDirty,
} from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const MAX_SIZE = tr("최대 크기", "Max size");
const FORMATS = tr("허용 형식", "Allowed types");

const controls = {
  title: ctl.text("FormSection title", tr("파일 업로드", "File uploads")),
  description: ctl.text("FormSection description", tr("팀원이 올리는 첨부 파일의 한도입니다.", "Limits for files your team attaches.")),
  level: ctl.select("level", ["2", "3", "4", "5", "6"], "3"),
  legend: ctl.text("Fieldset legend", tr("크기와 형식", "Size and type")),
  fieldsetDescription: ctl.text("Fieldset description", tr("바꾸면 새로 올리는 파일부터 적용됩니다.", "Changes apply to new uploads.")),
  row: ctl.bool(tr("form-row로 나란히", "Side by side (form-row)"), true, { description: tr("칸 너비 160px 이상이면 한 줄에 둡니다.", "Shares a row while each field gets 160px or more.") }),
  disabled: ctl.bool("Fieldset disabled"),
};

const VISIBILITY = [
  { value: "private", label: tr("초대한 사람만", "Invited people only") },
  { value: "team", label: tr("팀 전체", "Whole team") },
  { value: "public", label: tr("링크가 있는 누구나", "Anyone with the link") },
];
const DIGEST = [
  { value: "instant", label: tr("바로", "Instantly") },
  { value: "daily", label: tr("하루에 한 번", "Once a day") },
  { value: "weekly", label: tr("매주 월요일", "Every Monday") },
];

const initial = {
  name: tr("봄 워크숍", "Spring offsite"),
  slug: tr("spring-workshop", "spring-offsite"),
  visibility: "team",
  about: tr("4월 팀 워크숍 준비: 장소, 일정, 발표 자료.", "Planning the April team offsite: venue, agenda, slides."),
  digest: "daily",
  daily: 20 as number | null,
};

/** The page's one docked SaveBar: it unmounts with the page, so it never lingers over another one. */
function SettingsExample() {
  const f = useFormDirty(initial);
  const v = f.values;
  const [guard, setGuard] = useState(0);
  const [fail, setFail] = useState(false);
  const failRef = useRef(fail);
  failRef.current = fail;
  return (
    <form aria-label={tr("프로젝트 설정", "Project settings")} className="w-full rounded-lg bg-surface ring">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-3">
        <a
          href="#/formlayout"
          className="link text-sm"
          onClick={(e) => {
            e.preventDefault();
            if (f.count) setGuard((g) => g + 1);
            else toast(tr("프로젝트 목록으로 이동했습니다 (흉내)", "Went to the project list (simulated)"));
          }}
        >
          {tr("← 프로젝트 목록", "← Projects")}
        </a>
        <span className="ml-auto"><Checkbox label={tr("저장 실패 흉내", "Simulate a failed save")} checked={fail} onCheckedChange={setFail} /></span>
      </div>
      <FormSection title={tr("기본 정보", "General")} description={tr("프로젝트 이름과 주소는 초대받은 사람에게 보입니다.", "Invited people can see the project's name and URL.")}>
        <Field label={tr("프로젝트 이름", "Project name")} required>
          <Input name="name" value={v.name} onChange={(e) => f.set("name", e.target.value)} />
        </Field>
        <div className="form-row">
          <Field label={tr("주소", "URL")} required description={tr("소문자·숫자·-만 씁니다.", "Lowercase letters, numbers and - only.")}>
            <Input name="slug" className="mono" pattern="[a-z][a-z0-9\-]*" value={v.slug} onChange={(e) => f.set("slug", e.target.value)} />
          </Field>
          <Field label={tr("공개 범위", "Visibility")}>
            <Select name="visibility" options={VISIBILITY} value={v.visibility} onValueChange={(x) => f.set("visibility", x)} />
          </Field>
        </div>
        <Field label={tr("소개", "About")}>
          <Textarea name="about" limit={120} minRows={2} value={v.about} onChange={(e) => f.set("about", e.target.value)} />
        </Field>
      </FormSection>
      <FormSection title={tr("알림", "Notifications")} description={tr("새 댓글과 일정 변경을 받는 방법입니다.", "How you hear about new comments and schedule changes.")}>
        <div className="form-row">
          <Field label={tr("알림 묶음", "Digest")}>
            <Select name="digest" options={DIGEST} value={v.digest} onValueChange={(x) => f.set("digest", x)} />
          </Field>
          <Field label={tr("하루 알림 한도", "Daily limit")}>
            <NumberInput name="daily" min={5} max={100} step={5} suffix={tr("개", "per day")} value={v.daily} onValueChange={(x) => f.set("daily", x)} />
          </Field>
        </div>
      </FormSection>
      <SaveBar
        count={f.count}
        guard={guard}
        onDiscard={() => { f.revert(); toast(tr("변경을 버리고 이동했습니다 (흉내)", "Discarded changes and left (simulated)")); }}
        onRevert={() => f.revert()}
        onSave={async () => {
          const snap = f.values;
          await new Promise((r) => setTimeout(r, 900));
          if (failRef.current) throw new Error("503");
          f.commit(snap);
        }}
      />
    </form>
  );
}

const prefs = { mention: true, weekly: false, billing: true };
const PREF_LABELS = {
  mention: tr("나를 언급하면 알림", "Notify me when mentioned"),
  weekly: tr("주간 요약 메일", "Weekly summary email"),
  billing: tr("결제 실패 알림", "Failed payment alerts"),
};

function InlineExample() {
  const f = useFormDirty(prefs);
  return (
    <div className="grid w-full max-w-md gap-3">
      <div className="grid divide-y rounded-lg bg-surface ring">
        <Switch className="px-4 py-3" labelPosition="start" label={PREF_LABELS.mention} checked={f.values.mention} onCheckedChange={(c) => f.set("mention", c)} />
        <Switch className="px-4 py-3" labelPosition="start" label={PREF_LABELS.weekly} checked={f.values.weekly} onCheckedChange={(c) => f.set("weekly", c)} />
        <Switch className="px-4 py-3" labelPosition="start" label={PREF_LABELS.billing} checked={f.values.billing} onCheckedChange={(c) => f.set("billing", c)} />
      </div>
      <SaveBar
        docked={false}
        count={f.count}
        onRevert={() => f.revert()}
        onSave={async () => {
          await new Promise((r) => setTimeout(r, 600));
          f.commit();
        }}
      />
    </div>
  );
}

export default function FormLayoutPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr("760px 아래에서는 제목과 칸이 위아래로 쌓입니다.", "Below 760px, the title stacks above the fields.")}
        render={(v) => (
          <div className="rounded-lg bg-surface ring">
            <FormSection title={v.title} description={v.description || undefined} level={Number(v.level) as 2 | 3 | 4 | 5 | 6}>
              <Fieldset legend={v.legend || undefined} description={v.fieldsetDescription || undefined} disabled={v.disabled}>
                <div className={v.row ? "form-row" : "grid gap-5"}>
                  <Field label={MAX_SIZE}><NumberInput defaultValue={25} min={1} max={100} suffix="MB" /></Field>
                  <Field label={FORMATS}><Input className="mono" defaultValue="image/*, .pdf" /></Field>
                </div>
              </Fieldset>
            </FormSection>
          </div>
        )}
        code={(v) =>
          snippet(["Field", "Fieldset", "FormSection", "Input", "NumberInput"], jsx("FormSection", { title: v.title, description: v.description || undefined, level: unless(Number(v.level), 3) },
            jsx("Fieldset", { legend: v.legend || undefined, description: v.fieldsetDescription || undefined, disabled: v.disabled },
              jsx("div", { className: v.row ? "form-row" : "grid gap-5" }, [
                jsx("Field", { label: MAX_SIZE }, jsx("NumberInput", { defaultValue: raw("25"), min: 1, max: 100, suffix: "MB" })),
                jsx("Field", { label: FORMATS }, jsx("Input", { className: "mono", defaultValue: "image/*, .pdf" })),
              ]))))
        }
      />

      <Examples>
        <Example
          title={tr("프로젝트 설정과 저장 바", "Project settings with a save bar")}
          stage="fill"
          description={tr("칸을 바꾼 채 '← 프로젝트 목록'을 눌러 보세요. 저장 바가 막습니다.", "Change a field, then press “← Projects”. The save bar stops you.")}
          code={tr(`const f = useFormDirty({ name: "봄 워크숍", slug: "spring-workshop", visibility: "team", about: "…", digest: "daily", daily: 20 });
const [guard, setGuard] = useState(0);
const leave = () => (f.count ? setGuard((g) => g + 1) : goToList());

<form aria-label="프로젝트 설정">
  <FormSection title="기본 정보" description="프로젝트 이름과 주소는 초대받은 사람에게 보입니다.">
    <Field label="프로젝트 이름" required>
      <Input name="name" value={f.values.name} onChange={(e) => f.set("name", e.target.value)} />
    </Field>
    <div className="form-row">
      <Field label="주소" required description="소문자·숫자·-만 씁니다.">
        <Input name="slug" pattern="[a-z][a-z0-9\\-]*" value={f.values.slug} onChange={(e) => f.set("slug", e.target.value)} />
      </Field>
      <Field label="공개 범위">
        <Select name="visibility" options={visibility} value={f.values.visibility} onValueChange={(x) => f.set("visibility", x)} />
      </Field>
    </div>
    …
  </FormSection>
  <SaveBar
    count={f.count}
    guard={guard}
    onDiscard={() => { f.revert(); goToList(); }}
    onRevert={() => f.revert()}
    onSave={async () => {
      const snap = f.values;
      await api.saveProject(snap); // 거부하면 바가 오류 톤과 '다시 시도'로 바뀝니다
      f.commit(snap);
    }}
  />
</form>`, `const f = useFormDirty({ name: "Spring offsite", slug: "spring-offsite", visibility: "team", about: "…", digest: "daily", daily: 20 });
const [guard, setGuard] = useState(0);
const leave = () => (f.count ? setGuard((g) => g + 1) : goToList());

<form aria-label="Project settings">
  <FormSection title="General" description="Invited people can see the project's name and URL.">
    <Field label="Project name" required>
      <Input name="name" value={f.values.name} onChange={(e) => f.set("name", e.target.value)} />
    </Field>
    <div className="form-row">
      <Field label="URL" required description="Lowercase letters, numbers and - only.">
        <Input name="slug" pattern="[a-z][a-z0-9\\-]*" value={f.values.slug} onChange={(e) => f.set("slug", e.target.value)} />
      </Field>
      <Field label="Visibility">
        <Select name="visibility" options={visibility} value={f.values.visibility} onValueChange={(x) => f.set("visibility", x)} />
      </Field>
    </div>
    …
  </FormSection>
  <SaveBar
    count={f.count}
    guard={guard}
    onDiscard={() => { f.revert(); goToList(); }}
    onRevert={() => f.revert()}
    onSave={async () => {
      const snap = f.values;
      await api.saveProject(snap); // if it rejects, the bar turns to its error tone with "Retry"
      f.commit(snap);
    }}
  />
</form>`)}
        >
          <SettingsExample />
        </Example>

        <Example
          title={tr("카드 안의 저장 바", "A save bar in a card")}
          description={tr("docked={false}면 제자리에 놓입니다. 이때 shortcut과 warnOnUnload는 기본으로 꺼집니다.", "With docked={false} it sits in place, and shortcut and warnOnUnload are off by default.")}
          code={`const f = useFormDirty({ mention: true, weekly: false, billing: true });

<Switch labelPosition="start" label="${PREF_LABELS.mention}" checked={f.values.mention} onCheckedChange={(c) => f.set("mention", c)} />
<Switch labelPosition="start" label="${PREF_LABELS.weekly}" checked={f.values.weekly} onCheckedChange={(c) => f.set("weekly", c)} />
<Switch labelPosition="start" label="${PREF_LABELS.billing}" checked={f.values.billing} onCheckedChange={(c) => f.set("billing", c)} />
<SaveBar
  docked={false} // ${tr("인라인 바: ⌘S·떠날 때 확인은 기본 꺼짐(켜려면 shortcut, warnOnUnload)", "inline bar: ⌘S and the leave prompt are off by default (shortcut, warnOnUnload turn them on)")}
  count={f.count}
  onRevert={() => f.revert()}
  onSave={async () => { await savePrefs(f.values); f.commit(); }}
/>`}
        >
          <InlineExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="FormSection"
          note={tr("<section>의 속성(title 제외)을 받습니다. 제목이 구역의 이름(aria-labelledby)이 됩니다.", "Takes <section> attributes (except title). The title names the section (aria-labelledby).")}
          rows={[
            { name: "title", type: "ReactNode", required: true, description: tr("구역 제목.", "The section title.") },
            { name: "description", type: "ReactNode", description: tr("제목 아래 설명.", "A description under the title.") },
            { name: "level", type: "2 | 3 | 4 | 5 | 6", default: "3", description: tr("제목의 머리글 수준.", "The title's heading level.") },
          ]}
        />
        <PropsTable
          title="Fieldset"
          note={tr("<fieldset>의 속성을 받습니다. disabled는 안의 모든 컨트롤을 끕니다(네이티브).", "Takes <fieldset> attributes. disabled turns off every control inside (natively).")}
          rows={[
            { name: "legend", type: "ReactNode", description: tr("묶음 이름(<legend>).", "The group's name (<legend>).") },
            { name: "description", type: "ReactNode", description: tr("legend 아래 힌트(aria-describedby).", "A hint under the legend (aria-describedby).") },
          ]}
        />
        <PropsTable
          title="SaveBar"
          note={tr("<div role=\"region\"> 속성을 받습니다. 폼 밖에 두면 form에 폼 id를 줍니다.", "Takes <div role=\"region\"> attributes. Outside the form, set form to the form's id.")}
          rows={[
            { name: "count", type: "number", required: true, description: tr("저장된 값과 다른 칸의 수. 0이면 바가 내려갑니다.", "How many fields differ from the saved values. At 0 the bar slides away.") },
            { name: "onSave", type: "() => unknown", required: true, description: tr("네이티브 검사를 통과한 뒤 실행. 거부하면 오류 톤.", "Runs once native validation passes. A rejection shows the error tone.") },
            { name: "onRevert", type: "() => readonly string[] | void", required: true, description: tr("저장된 값으로 돌립니다. 돌린 칸의 name 목록을 돌려주면 그 칸이 깜빡입니다.", "Restores the saved values. Return the reverted fields' names to flash them.") },
            { name: "guard", type: "number", default: "0", description: tr("떠나려다 막힐 때마다 1씩 올립니다. 바가 흔들리며 onDiscard를 내놓습니다.", "Bump it each time leaving is blocked. The bar shakes and offers onDiscard.") },
            { name: "onDiscard", type: "() => void", description: tr("\"버리고 이동\"을 눌렀을 때.", "Called on \"Discard and leave\".") },
            { name: "form", type: "string", description: tr("바가 폼 밖에 있을 때 그 폼의 id.", "The form's id, when the bar sits outside it.") },
            { name: "docked", type: "boolean", default: "true", description: tr("화면 아래에 고정. false면 제자리에 놓이는 인라인 바.", "Pinned to the bottom of the screen. false makes it an inline bar.") },
            { name: "shortcut", type: "boolean", default: tr("docked일 때 true, 인라인은 false", "true when docked, false inline"), description: tr("⌘S / Ctrl+S로 저장.", "Save with ⌘S / Ctrl+S.") },
            { name: "warnOnUnload", type: "boolean", default: tr("docked일 때 true, 인라인은 false", "true when docked, false inline"), description: tr("변경이 있는 동안 페이지를 떠나면 브라우저가 묻습니다.", "The browser asks before leaving while there are changes.") },
            { name: "messages", type: "Partial<SaveBarMessages>", description: tr("문구 바꾸기: dirty, guard, saving, saved, error, save, retry, revert, discard, region.", "Replace its text: dirty, guard, saving, saved, error, save, retry, revert, discard, region.") },
          ]}
        />
        <PropsTable
          title="useFormDirty(initial)"
          note={tr("평평한 값 묶음을 저장한 값과 Object.is로 비교합니다(객체는 바꿀 때 새로). 돌려주는 것:", "Compares a flat set of values with the saved ones using Object.is (replace objects, don't mutate). Returns:")}
          rows={[
            { name: "values / saved", type: "T", description: tr("지금 값과 마지막으로 저장한 값.", "The current values and the last saved ones.") },
            { name: "set", type: "(key, value) => void", description: tr("칸 하나를 바꿉니다.", "Sets one field.") },
            { name: "setValues", type: "Dispatch<SetStateAction<T>>", description: tr("여러 칸을 한 번에.", "Sets several at once.") },
            { name: "dirty / count", type: "string[] / number", description: tr("바뀐 칸의 이름과 수(SaveBar의 count).", "The changed fields' names and count (SaveBar's count).") },
            { name: "isDirty", type: "(key) => boolean", description: tr("그 칸이 바뀌었는지.", "Whether that field changed.") },
            { name: "revert", type: "() => string[]", description: tr("저장된 값으로 돌리고 바뀌었던 이름을 돌려줍니다(SaveBar의 onRevert에 그대로).", "Restores the saved values and returns the changed names (pass it straight to SaveBar's onRevert).") },
            { name: "commit", type: "(next?: T) => void", description: tr("이 값(기본: 지금 값)을 새 저장 기준으로.", "Makes these values (default: the current ones) the new saved baseline.") },
          ]}
        />
      </Props>
    </>
  );
}
