import { useRef, useState } from "react";
import {
  Checkbox, Field, Fieldset, FormSection, Input, NumberInput, SaveBar, Select, Switch, Textarea, toast, useFormDirty,
} from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const controls = {
  title: ctl.text("FormSection title", "파일 업로드"),
  description: ctl.text("FormSection description", "팀원이 올리는 첨부 파일의 한도입니다."),
  level: ctl.select("level", ["2", "3", "4", "5", "6"], "3"),
  legend: ctl.text("Fieldset legend", "크기와 형식"),
  fieldsetDescription: ctl.text("Fieldset description", "바꾸면 새로 올리는 파일부터 적용됩니다."),
  row: ctl.bool("form-row로 나란히", true, { description: "칸 너비 160px 이상이면 한 줄에 둡니다." }),
  disabled: ctl.bool("Fieldset disabled"),
};

const VISIBILITY = [{ value: "private", label: "초대한 사람만" }, { value: "team", label: "팀 전체" }, { value: "public", label: "링크가 있는 누구나" }];
const DIGEST = [{ value: "instant", label: "바로" }, { value: "daily", label: "하루에 한 번" }, { value: "weekly", label: "매주 월요일" }];

const initial = { name: "봄 워크숍", slug: "spring-workshop", visibility: "team", about: "4월 팀 워크숍 준비: 장소, 일정, 발표 자료.", digest: "daily", daily: 20 as number | null };

/** The page's one docked SaveBar: it unmounts with the page, so it never lingers over another one. */
function SettingsExample() {
  const f = useFormDirty(initial);
  const v = f.values;
  const [guard, setGuard] = useState(0);
  const [fail, setFail] = useState(false);
  const failRef = useRef(fail);
  failRef.current = fail;
  return (
    <form aria-label="프로젝트 설정" className="w-full rounded-lg bg-surface ring">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-3">
        <a
          href="#/formlayout"
          className="link text-sm"
          onClick={(e) => {
            e.preventDefault();
            if (f.count) setGuard((g) => g + 1);
            else toast("프로젝트 목록으로 이동했습니다 (흉내)");
          }}
        >
          ← 프로젝트 목록
        </a>
        <span className="ml-auto"><Checkbox label="저장 실패 흉내" checked={fail} onCheckedChange={setFail} /></span>
      </div>
      <FormSection title="기본 정보" description="프로젝트 이름과 주소는 초대받은 사람에게 보입니다.">
        <Field label="프로젝트 이름" required>
          <Input name="name" value={v.name} onChange={(e) => f.set("name", e.target.value)} />
        </Field>
        <div className="form-row">
          <Field label="주소" required description="소문자·숫자·-만 씁니다.">
            <Input name="slug" className="mono" pattern="[a-z][a-z0-9\-]*" value={v.slug} onChange={(e) => f.set("slug", e.target.value)} />
          </Field>
          <Field label="공개 범위">
            <Select name="visibility" options={VISIBILITY} value={v.visibility} onValueChange={(x) => f.set("visibility", x)} />
          </Field>
        </div>
        <Field label="소개">
          <Textarea name="about" limit={120} minRows={2} value={v.about} onChange={(e) => f.set("about", e.target.value)} />
        </Field>
      </FormSection>
      <FormSection title="알림" description="새 댓글과 일정 변경을 받는 방법입니다.">
        <div className="form-row">
          <Field label="알림 묶음">
            <Select name="digest" options={DIGEST} value={v.digest} onValueChange={(x) => f.set("digest", x)} />
          </Field>
          <Field label="하루 알림 한도">
            <NumberInput name="daily" min={5} max={100} step={5} suffix="개" value={v.daily} onValueChange={(x) => f.set("daily", x)} />
          </Field>
        </div>
      </FormSection>
      <SaveBar
        count={f.count}
        guard={guard}
        onDiscard={() => { f.revert(); toast("변경을 버리고 이동했습니다 (흉내)"); }}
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

function InlineExample() {
  const f = useFormDirty(prefs);
  return (
    <div className="grid w-full max-w-md gap-3">
      <div className="grid divide-y rounded-lg bg-surface ring">
        <Switch className="px-4 py-3" labelPosition="start" label="나를 언급하면 알림" checked={f.values.mention} onCheckedChange={(c) => f.set("mention", c)} />
        <Switch className="px-4 py-3" labelPosition="start" label="주간 요약 메일" checked={f.values.weekly} onCheckedChange={(c) => f.set("weekly", c)} />
        <Switch className="px-4 py-3" labelPosition="start" label="결제 실패 알림" checked={f.values.billing} onCheckedChange={(c) => f.set("billing", c)} />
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
        description="FormSection은 왼쪽에 제목과 설명, 오른쪽에 칸을 두고 760px 아래에서는 쌓입니다. Fieldset의 disabled는 안의 컨트롤을 모두 끕니다(네이티브)."
        render={(v) => (
          <div className="rounded-lg bg-surface ring">
            <FormSection title={v.title} description={v.description || undefined} level={Number(v.level) as 2 | 3 | 4 | 5 | 6}>
              <Fieldset legend={v.legend || undefined} description={v.fieldsetDescription || undefined} disabled={v.disabled}>
                <div className={v.row ? "form-row" : "grid gap-5"}>
                  <Field label="최대 크기"><NumberInput defaultValue={25} min={1} max={100} suffix="MB" /></Field>
                  <Field label="허용 형식"><Input className="mono" defaultValue="image/*, .pdf" /></Field>
                </div>
              </Fieldset>
            </FormSection>
          </div>
        )}
        code={(v) =>
          snippet(["Field", "Fieldset", "FormSection", "Input", "NumberInput"], jsx("FormSection", { title: v.title, description: v.description || undefined, level: unless(Number(v.level), 3) },
            jsx("Fieldset", { legend: v.legend || undefined, description: v.fieldsetDescription || undefined, disabled: v.disabled },
              jsx("div", { className: v.row ? "form-row" : "grid gap-5" }, [
                jsx("Field", { label: "최대 크기" }, jsx("NumberInput", { defaultValue: raw("25"), min: 1, max: 100, suffix: "MB" })),
                jsx("Field", { label: "허용 형식" }, jsx("Input", { className: "mono", defaultValue: "image/*, .pdf" })),
              ]))))
        }
      />

      <Examples>
        <Example
          title="프로젝트 설정과 저장 바"
          stage="fill"
          description="칸을 바꾸면 화면 아래에 저장 바가 올라와 바뀐 수를 셉니다. 되돌리기는 바뀐 칸을 한 번씩 깜빡이고, 저장(⌘S / Ctrl+S)은 폼 검사를 거칩니다. 바꾼 채로 '← 프로젝트 목록'을 누르면 바가 흔들리며 막습니다."
          code={`const f = useFormDirty({ name: "봄 워크숍", slug: "spring-workshop", visibility: "team", about: "…", digest: "daily", daily: 20 });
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
</form>`}
        >
          <SettingsExample />
        </Example>

        <Example
          title="카드 안의 저장 바"
          description="docked={false}면 바가 자기 자리에 놓이고, 바뀐 것이 없을 때는 사라집니다. 한 페이지에 여러 개 둘 수 있게 인라인 바는 ⌘S(shortcut)와 떠날 때 확인(warnOnUnload)이 기본으로 꺼져 있습니다. 이 바 하나만 있는 화면이면 둘 다 켜 주세요."
          code={`const f = useFormDirty({ mention: true, weekly: false, billing: true });

<Switch labelPosition="start" label="나를 언급하면 알림" checked={f.values.mention} onCheckedChange={(c) => f.set("mention", c)} />
<Switch labelPosition="start" label="주간 요약 메일" checked={f.values.weekly} onCheckedChange={(c) => f.set("weekly", c)} />
<Switch labelPosition="start" label="결제 실패 알림" checked={f.values.billing} onCheckedChange={(c) => f.set("billing", c)} />
<SaveBar
  docked={false} // 인라인 바: ⌘S·떠날 때 확인은 기본 꺼짐(켜려면 shortcut, warnOnUnload)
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
          note="<section>의 속성(title 제외)을 받습니다. 제목이 구역의 이름(aria-labelledby)이 됩니다."
          rows={[
            { name: "title", type: "ReactNode", required: true, description: "구역 제목." },
            { name: "description", type: "ReactNode", description: "제목 아래 설명." },
            { name: "level", type: "2 | 3 | 4 | 5 | 6", default: "3", description: "제목의 머리글 수준(페이지 개요에 맞춤)." },
          ]}
        />
        <PropsTable
          title="Fieldset"
          note="<fieldset>의 속성을 받습니다. disabled는 안의 모든 컨트롤을 끕니다(네이티브)."
          rows={[
            { name: "legend", type: "ReactNode", description: "묶음 이름(<legend>)." },
            { name: "description", type: "ReactNode", description: "legend 아래 힌트(aria-describedby)." },
          ]}
        />
        <PropsTable
          title="SaveBar"
          note="<div role=&quot;region&quot;>의 속성을 받습니다. 폼 안에 두면 그 폼의 submit이 저장이 되고, 밖에 두면 form에 폼 id를 줍니다."
          rows={[
            { name: "count", type: "number", required: true, description: "저장된 값과 다른 칸의 수. 0보다 크면 올라오고 0이면 내려갑니다." },
            { name: "onSave", type: "() => unknown", required: true, description: "네이티브 검사를 통과한 뒤 실행. 이행하면 저장됨(그때 기준값을 commit), 거부하면 오류 톤." },
            { name: "onRevert", type: "() => readonly string[] | void", required: true, description: "저장된 값으로 돌립니다. 돌린 칸의 name 목록을 돌려주면 그 칸이 한 번씩 깜빡입니다." },
            { name: "guard", type: "number", default: "0", description: "저장 안 한 채 떠나려다 막힐 때마다 1씩 올립니다: 바가 알리고 흔들리며 onDiscard를 내놓습니다." },
            { name: "onDiscard", type: "() => void", description: "\"버리고 이동\": 변경을 버리고 계속 갑니다." },
            { name: "form", type: "string", description: "바가 폼 밖에 있을 때 그 폼의 id." },
            { name: "docked", type: "boolean", default: "true", description: "화면 아래에 고정. AppShell 안에서는 본문 가운데에 맞춥니다. false면 자기 자리에 놓이는 인라인 바." },
            { name: "shortcut", type: "boolean", default: "docked일 때 true, 인라인은 false", description: "⌘S / Ctrl+S로 저장(붙어 있는 동안 브라우저 저장 창을 막음)." },
            { name: "warnOnUnload", type: "boolean", default: "docked일 때 true, 인라인은 false", description: "변경이 있는 동안 페이지를 떠나면 브라우저가 묻습니다." },
            { name: "messages", type: "Partial<SaveBarMessages>", description: "문구 바꾸기: dirty, guard, saving, saved, error, save, retry, revert, discard, region." },
          ]}
        />
        <PropsTable
          title="useFormDirty(initial)"
          note="평평한 값 묶음을 마지막으로 저장한 값과 비교합니다(Object.is: 값은 원시값으로 두거나 바꿀 때 새 객체로). 돌려주는 것:"
          rows={[
            { name: "values / saved", type: "T", description: "지금 값과 마지막으로 저장한 값." },
            { name: "set", type: "(key, value) => void", description: "칸 하나를 바꿉니다." },
            { name: "setValues", type: "Dispatch<SetStateAction<T>>", description: "여러 칸을 한 번에." },
            { name: "dirty / count", type: "string[] / number", description: "바뀐 칸의 이름과 수(SaveBar의 count)." },
            { name: "isDirty", type: "(key) => boolean", description: "그 칸이 바뀌었는지." },
            { name: "revert", type: "() => string[]", description: "저장된 값으로 돌리고 바뀌었던 이름을 돌려줍니다(SaveBar의 onRevert에 그대로)." },
            { name: "commit", type: "(next?: T) => void", description: "이 값(기본: 지금 값)을 새 저장 기준으로." },
          ]}
        />
      </Props>
    </>
  );
}
