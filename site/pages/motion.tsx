import { useRef, useState } from "react";
import { Badge, Button, duration, easing, reducedMotion, toast } from "@yakihyuk0728/stratum-ui";
import { snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const DURATIONS = ["--dur-fast", "--dur", "--dur-slow"] as const;
const EASINGS = ["--ease-out", "--ease-in", "--ease-emph", "--ease-spring"] as const;

const controls = {
  dur: ctl.radio("duration 토큰", DURATIONS, "--dur-slow"),
  ease: ctl.select("easing 토큰", EASINGS, "--ease-out"),
  distance: ctl.number("이동 거리(px)", 160, { min: 40, max: 240, step: 20 }),
};

/** A box that slides with the chosen tokens; the readout shows what the helpers returned. */
function Runner({ dur, ease, distance }: { dur: (typeof DURATIONS)[number]; ease: (typeof EASINGS)[number]; distance: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [out, setOut] = useState(false);
  const [read, setRead] = useState<{ ms: number; curve: string; reduced: boolean } | null>(null);
  const run = () => {
    const ms = duration(dur), curve = easing(ease);
    setRead({ ms, curve, reduced: reducedMotion() });
    const to = out ? 0 : distance;
    box.current?.animate([{ translate: `${out ? distance : 0}px 0` }, { translate: `${to}px 0` }], { duration: ms, easing: curve, fill: "forwards" });
    setOut(!out);
  };
  return (
    <div className="grid w-full max-w-sm gap-4">
      <div className="overflow-hidden rounded-lg bg-surface p-2 ring">
        <div ref={box} className="size-10 rounded-md bg-accent" aria-hidden />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={run}>{out ? "되돌리기" : "움직이기"}</Button>
        {read && (
          <span className="flex flex-wrap gap-1.5" aria-live="polite">
            <Badge>{read.ms}ms</Badge>
            <Badge className="font-mono">{read.curve}</Badge>
            <Badge tone={read.reduced ? "warning" : "success"} dot>{read.reduced ? "동작 줄이기" : "모션 켜짐"}</Badge>
          </span>
        )}
      </div>
    </div>
  );
}

function CopyFlash() {
  const target = useRef<HTMLSpanElement>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span ref={target} className="rounded-md bg-surface px-3 py-2 font-mono text-sm ring">ACME-7F2K-90QZ</span>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          target.current?.animate([{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], { duration: duration("--dur"), easing: easing("--ease-spring") });
          toast("초대 코드를 복사했습니다", { tone: "success" });
        }}
      >
        코드 복사
      </Button>
    </div>
  );
}

export default function MotionPage() {
  return (
    <>
      <Playground
        title="직접 해 보기"
        description="버튼을 누르면 고른 토큰을 duration()·easing()으로 읽어 element.animate에 넘깁니다. OS의 동작 줄이기가 켜져 있으면 duration()이 0을 돌려줍니다."
        controls={controls}
        render={(v) => <Runner key={`${v.distance}`} dur={v.dur} ease={v.ease} distance={v.distance} />}
        code={(v) =>
          snippet(["duration", "easing"], `const box = useRef<HTMLDivElement>(null);

function slide() {
  box.current?.animate(
    [{ translate: "0 0" }, { translate: "${v.distance}px 0" }],
    { duration: duration("${v.dur}"), easing: easing("${v.ease}"), fill: "forwards" },
  );
}`)
        }
      />

      <Examples>
        <Example
          title="복사했을 때 살짝 튀기"
          description="작은 팝에는 --ease-spring을 씁니다. 동작 줄이기에서는 duration()이 0이라 바로 끝납니다."
          code={`import { duration, easing, toast } from "@yakihyuk0728/stratum-ui";

function copied(el: HTMLElement) {
  el.animate([{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], {
    duration: duration("--dur"),
    easing: easing("--ease-spring"),
  });
  toast("초대 코드를 복사했습니다", { tone: "success" });
}`}
        >
          <CopyFlash />
        </Example>

        <Example
          title="스크롤 방식 고르기"
          description="reducedMotion()은 OS 설정(prefers-reduced-motion)이나 <html data-motion=&quot;reduce&quot;>를 봅니다. 부드러운 스크롤 같은 브라우저 동작도 여기에 맞춥니다."
          code={`import { reducedMotion } from "@yakihyuk0728/stratum-ui";

el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });`}
        >
          <p className="text-sm">
            지금 이 브라우저: <Badge tone={reducedMotion() ? "warning" : "success"} dot>{reducedMotion() ? "동작 줄이기" : "모션 켜짐"}</Badge>
          </p>
        </Example>
      </Examples>

      <Props description="React 컴포넌트가 아니라 함수입니다. 값은 CSS 토큰에서 읽으므로 테마가 토큰을 바꾸면 함께 바뀝니다.">
        <PropsTable
          title="reducedMotion"
          rows={[
            { name: "reducedMotion()", type: "() => boolean", description: "OS의 동작 줄이기(prefers-reduced-motion: reduce) 또는 <html data-motion=\"reduce\">이면 true. 서버(window 없음)에서는 true, matchMedia가 없는 환경에서는 false." },
          ]}
        />
        <PropsTable
          title="duration"
          rows={[
            { name: "duration(token)", type: '(token: "--dur-fast" | "--dur" | "--dur-slow" | string) => number', description: "시간 토큰을 ms로(\"--dur-slow\" → 320). \"320ms\"와 \".32s\" 모두 읽습니다. 동작 줄이기에서는 0." },
          ]}
        />
        <PropsTable
          title="easing"
          rows={[
            { name: "easing(token)", type: '(token: "--ease-out" | "--ease-in" | "--ease-emph" | "--ease-spring") => string', description: "곡선 토큰의 cubic-bezier(...) 문자열. 읽지 못하면 \"ease\"." },
          ]}
        />
      </Props>
    </>
  );
}
