import { useState } from "react";
import { QRCode, encodeQR } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const URL = "https://stratum.dev/docs/qrcode";

const Logo = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="5" fill="var(--color-accent)" />
    <path d="M7 15.5 12 7l5 8.5z" fill="var(--color-surface)" />
  </svg>
);

const controls = {
  value: ctl.text("value", URL),
  level: ctl.radio("level", ["L", "M", "Q", "H"], "M", { description: tr("오류 정정. 높을수록 가려지거나 더러워져도 읽히지만 촘촘해집니다.", "Error correction: higher survives more damage but packs more modules.") }),
  size: ctl.number("size", 160, { min: 64, max: 320, step: 8 }),
  margin: ctl.number("margin", 4, { min: 0, max: 8 }),
  logo: ctl.bool("logo", false, { description: tr("가운데 로고. level=\"H\"를 쓰세요.", "A logo in the middle; use level=\"H\".") }),
  status: ctl.radio("status", ["active", "loading", "expired"], "active"),
};

function Expiring() {
  const [n, setN] = useState(1);
  const [status, setStatus] = useState<"active" | "loading" | "expired">("expired");
  return (
    <QRCode
      value={`stratum://login?session=${n}`}
      status={status}
      label={tr("로그인 QR", "Sign-in QR")}
      onRefresh={() => { setStatus("loading"); setTimeout(() => { setN((x) => x + 1); setStatus("active"); setTimeout(() => setStatus("expired"), 8000); }, 600); }}
    />
  );
}

export default function QRCodePage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr(
          "의존성 없는 인코더(숫자·영숫자·UTF-8 바이트, L–H, 가장 작은 버전, 가장 좋은 마스크)로 그린 SVG. 크기를 바꿔도 선명하고, 다크 모드에서도 밝은 바탕에 어두운 모듈이라 어느 스캐너로도 읽힙니다. 이름은 \"QR 코드: 값\"입니다.",
          "An SVG from a dependency-free encoder (numeric, alphanumeric and UTF-8 byte modes, levels L–H, the smallest version, the best mask). Sharp at any size, and dark modules on a light ground in dark mode too, so every scanner reads it. Its name is \"QR code: value\".",
        )}
        render={(v) => <QRCode value={v.value} level={v.level} size={v.size} margin={v.margin} logo={v.logo ? <Logo /> : undefined} status={v.status} onRefresh={() => {}} />}
        code={(v) => snippet(["QRCode"], jsx("QRCode", {
          value: v.value,
          level: unless(v.level, "M"),
          size: unless(v.size, 160),
          margin: unless(v.margin, 4),
          logo: v.logo ? { raw: `<img src="/logo.svg" alt="" />` } : undefined,
          status: unless(v.status, "active"),
          onRefresh: v.status === "expired" ? { raw: "() => issueNewCode()" } : undefined,
        }))}
      />

      <Examples>
        <Example
          title={tr("만료되는 로그인 코드", "A sign-in code that expires")}
          description={tr("status=\"expired\"는 코드를 흐리게 하고 새로 고침 버튼을 보입니다(onRefresh). 새 코드를 받는 동안은 \"loading\".", "status=\"expired\" fades the code and shows a refresh button (onRefresh); \"loading\" while the new one comes.")}
          code={`<QRCode value={loginUrl} status={status} onRefresh={async () => {
  setStatus("loading");
  setLoginUrl(await issueCode());
  setStatus("active");
}} />`}
        >
          <Expiring />
        </Example>
        <Example
          title={tr("인코더만 쓰기", "The encoder on its own")}
          description={tr("encodeQR은 DOM 없이 모듈 배열을 줍니다. 서버에서 PNG를 만들거나 직접 그릴 때.", "encodeQR returns the module grid with no DOM: for a server-made PNG or your own drawing.")}
          code={`const qr = encodeQR("${URL}", { level: "M" });
qr.version; // ${encodeQR(URL).version}
qr.size;    // ${encodeQR(URL).size}  (17 + 4 × version)
qr.mask;    // ${encodeQR(URL).mask}
qr.modules[y * qr.size + x]; // 1 = ${tr("어두운 칸", "dark")}`}
        >
          <QRCode value={URL} size={120} margin={2} />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="QRCode"
          note={tr("네이티브 속성은 바깥 <div>로 갑니다. 코드는 role=\"img\"인 <svg>입니다.", "Native attributes go to the outer <div>. The code is an <svg> with role=\"img\".")}
          rows={[
            { name: "value", type: "string", required: true, description: tr("담을 글(주소, 결제 문자열, Wi-Fi 설정…).", "What it holds (a URL, a payment string, a Wi-Fi config…).") },
            { name: "level", type: '"L" | "M" | "Q" | "H"', default: '"M"', description: tr("오류 정정: 약 7·15·25·30%가 가려져도 읽힘.", "Error correction: survives about 7, 15, 25 or 30% damage.") },
            { name: "size", type: "number", default: "160", description: tr("너비·높이(px).", "Width and height (px).") },
            { name: "margin", type: "number", default: "4", description: tr("둘레 여백(모듈 수). 스캐너 권장은 4.", "The quiet zone in modules; scanners want 4.") },
            { name: "color / background", type: "string", description: tr("모듈과 바탕 색(기본은 토큰, 늘 어두운 모듈에 밝은 바탕).", "Module and ground colours (tokens by default, always dark on light).") },
            { name: "logo / logoSize", type: "ReactNode / number", default: "— / 0.22", description: tr("가운데 로고와 구멍 너비(0.1–0.3). H가 아니면 개발 중 경고.", "A logo in the middle and its hole's width (0.1–0.3); warns in development below H.") },
            { name: "status", type: '"active" | "loading" | "expired"', default: '"active"', description: tr("덮개: 회전 표시, 또는 만료 안내와 새로 고침.", "The cover: a spinner, or the expired note with a refresh button.") },
            { name: "onRefresh", type: "() => void", description: tr("만료 덮개의 새로 고침 버튼.", "The expired cover's refresh button.") },
            { name: "label", type: "string", default: tr('"QR 코드: " + value', '"QR code: " + value'), description: tr("접근 가능한 이름.", "The accessible name.") },
          ]}
        />
        <PropsTable
          title="encodeQR(text, options)"
          rows={[
            { name: "level / mode", type: '"L"…"H" / "numeric" | "alphanumeric" | "byte"', description: tr("기본 M, 모드는 자동.", "M by default; the mode is picked for you.") },
            { name: "minVersion / maxVersion / mask", type: "number", description: tr("버전 범위(1–40)와 마스크 고정(0–7).", "The version range (1–40) and a fixed mask (0–7).") },
            { name: tr("반환", "returns"), type: "{ version, size, level, mode, mask, modules }", description: tr("modules는 size × size Uint8Array(1이 어두운 칸). 담기지 않으면 RangeError.", "modules is a size × size Uint8Array (1 = dark). Throws RangeError when it doesn't fit.") },
          ]}
        />
      </Props>
    </>
  );
}
