import { useRef, useState } from "react";
import { Badge, Button, duration, easing, reducedMotion, toast } from "@yakihyuk0728/stratum-ui";
import { snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const DURATIONS = ["--dur-fast", "--dur", "--dur-slow"] as const;
const EASINGS = ["--ease-out", "--ease-in", "--ease-emph", "--ease-spring"] as const;

const controls = {
  dur: ctl.radio(tr("duration 토큰", "Duration token"), DURATIONS, "--dur-slow"),
  ease: ctl.select(tr("easing 토큰", "Easing token"), EASINGS, "--ease-out"),
  distance: ctl.number(tr("이동 거리(px)", "Distance (px)"), 160, { min: 40, max: 240, step: 20 }),
};

const REDUCED = tr("동작 줄이기", "Reduced motion");
const MOTION_ON = tr("모션 켜짐", "Motion on");
const COPIED = tr("초대 코드를 복사했습니다", "Invite code copied");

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
        <Button size="sm" onClick={run}>{out ? tr("되돌리기", "Move back") : tr("움직이기", "Move")}</Button>
        {read && (
          <span className="flex flex-wrap gap-1.5" aria-live="polite">
            <Badge>{read.ms}ms</Badge>
            <Badge className="font-mono">{read.curve}</Badge>
            <Badge tone={read.reduced ? "warning" : "success"} dot>{read.reduced ? REDUCED : MOTION_ON}</Badge>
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
          toast(COPIED, { tone: "success" });
        }}
      >
        {tr("코드 복사", "Copy code")}
      </Button>
    </div>
  );
}

export default function MotionPage() {
  return (
    <>
      <Playground
        description={tr("토큰을 고르고 눌러 보세요. 동작 줄이기에서는 duration()이 0입니다.", "Pick the tokens and press the button. With reduced motion, duration() returns 0.")}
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
          title={tr("복사했을 때 살짝 튀기", "A little pop on copy")}
          description={tr("작은 팝에는 --ease-spring을 씁니다.", "Use --ease-spring for small pops.")}
          code={`import { duration, easing, toast } from "@yakihyuk0728/stratum-ui";

function copied(el: HTMLElement) {
  el.animate([{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], {
    duration: duration("--dur"),
    easing: easing("--ease-spring"),
  });
  toast("${COPIED}", { tone: "success" });
}`}
        >
          <CopyFlash />
        </Example>

        <Example
          title={tr("스크롤 방식 고르기", "Choosing a scroll behavior")}
          description={tr("부드러운 스크롤도 reducedMotion()에 맞춥니다.", "Smooth scrolling should follow reducedMotion() too.")}
          code={`import { reducedMotion } from "@yakihyuk0728/stratum-ui";

el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });`}
        >
          <p className="text-sm">
            {tr("지금 이 브라우저:", "This browser right now:")} <Badge tone={reducedMotion() ? "warning" : "success"} dot>{reducedMotion() ? REDUCED : MOTION_ON}</Badge>
          </p>
        </Example>
      </Examples>

      <Props description={tr("값을 CSS 토큰에서 읽어 테마를 따릅니다.", "Values are read from the CSS tokens, so they follow the theme.")}>
        <PropsTable
          title="reducedMotion"
          rows={[
            { name: "reducedMotion()", type: "() => boolean", description: tr("OS의 동작 줄이기(prefers-reduced-motion: reduce) 또는 <html data-motion=\"reduce\">이면 true. 서버(window 없음)에서는 true, matchMedia가 없는 환경에서는 false.", "true when the OS asks for reduced motion (prefers-reduced-motion: reduce) or with <html data-motion=\"reduce\">. true on the server (no window); false where matchMedia is missing.") },
          ]}
        />
        <PropsTable
          title="duration"
          rows={[
            { name: "duration(token)", type: '(token: "--dur-fast" | "--dur" | "--dur-slow" | string) => number', description: tr("시간 토큰을 ms로(\"--dur-slow\" → 320). \"320ms\"와 \".32s\" 모두 읽습니다. 동작 줄이기에서는 0.", "A duration token in ms (\"--dur-slow\" → 320). Reads both \"320ms\" and \".32s\". 0 with reduced motion.") },
          ]}
        />
        <PropsTable
          title="easing"
          rows={[
            { name: "easing(token)", type: '(token: "--ease-out" | "--ease-in" | "--ease-emph" | "--ease-spring") => string', description: tr("곡선 토큰의 cubic-bezier(...) 문자열. 읽지 못하면 \"ease\".", "The token's cubic-bezier(...) string, or \"ease\" if it can't be read.") },
          ]}
        />
      </Props>
    </>
  );
}
