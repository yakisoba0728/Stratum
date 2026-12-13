import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "../../src/react/button";
import { Field } from "../../src/react/form";
import { Tree, type TreeNode } from "../../src/react/tree";

export const title = "Tree";

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
const Folder = () => <Svg><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z" /></Svg>;
const File = () => <Svg><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z" /><path d="M14 2v5h6" /></Svg>;
const Image = () => <Svg><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" /></Svg>;
const User = () => <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></Svg>;

const card = "grid content-start gap-3 rounded-lg bg-surface p-5 ring";

const files: TreeNode[] = [
  {
    id: "design", label: "디자인", icon: <Folder />, children: [
      { id: "logo", label: "로고.svg", icon: <Image /> },
      { id: "brand", label: "브랜드 가이드.pdf", icon: <File /> },
      {
        id: "screens", label: "화면", icon: <Folder />, children: [
          { id: "home", label: "홈.png", icon: <Image /> },
          { id: "settings", label: "설정.png", icon: <Image /> },
          { id: "billing", label: "결제.png", icon: <Image /> },
        ],
      },
    ],
  },
  {
    id: "finance", label: "재무", icon: <Folder />, children: [
      { id: "budget", label: "2026 예산.xlsx", icon: <File /> },
      { id: "invoices", label: "청구서", icon: <Folder />, children: [{ id: "inv-11", label: "11월.pdf", icon: <File /> }, { id: "inv-12", label: "12월.pdf", icon: <File /> }] },
      { id: "audit", label: "감사 기록 (잠김)", icon: <Folder />, disabled: true, children: [{ id: "audit-1", label: "1분기.pdf", icon: <File /> }] },
    ],
  },
  { id: "meeting", label: "회의록.md", icon: <File /> },
  { id: "notes", label: "노트.txt", icon: <File /> },
];

const regions: TreeNode[] = [
  {
    id: "seoul", label: "서울", children: [
      { id: "gangnam", label: "강남구", children: [{ id: "yeoksam", label: "역삼동" }, { id: "samseong", label: "삼성동" }] },
      { id: "mapo", label: "마포구", children: [{ id: "hapjeong", label: "합정동" }, { id: "mangwon", label: "망원동" }] },
      { id: "jongno", label: "종로구" },
    ],
  },
  { id: "busan", label: "부산", children: [{ id: "haeundae", label: "해운대구" }, { id: "suyeong", label: "수영구", disabled: true }] },
  { id: "jeju", label: "제주" },
];

const permissions: TreeNode[] = [
  { id: "projects", label: "프로젝트", children: [{ id: "projects.read", label: "보기" }, { id: "projects.write", label: "편집" }, { id: "projects.delete", label: "삭제" }] },
  { id: "billing", label: "결제", children: [{ id: "billing.read", label: "청구서 보기" }, { id: "billing.manage", label: "결제 수단 관리" }] },
  { id: "members", label: "팀원", children: [{ id: "members.invite", label: "초대" }, { id: "members.remove", label: "내보내기", disabled: true }] },
];

const org: TreeNode[] = [
  { id: "product", label: "제품 본부", hasChildren: true },
  { id: "growth", label: "성장 본부", hasChildren: true },
  { id: "ops", label: "운영 (불러오기 실패)", hasChildren: true },
];
const people: Record<string, TreeNode[]> = {
  product: [{ id: "design-team", label: "디자인 팀", hasChildren: true }, { id: "kim", label: "김하나", icon: <User /> }],
  "design-team": [{ id: "lee", label: "이도윤", icon: <User /> }, { id: "park", label: "박서연", icon: <User /> }],
  growth: [{ id: "choi", label: "최민", icon: <User /> }, { id: "jung", label: "정다은", icon: <User /> }],
  ops: [{ id: "han", label: "한지우", icon: <User /> }],
};
let failures = 0;
/** A slow server: 600ms per branch; 운영 fails on the first try. */
const fetchTeam = (node: TreeNode) =>
  new Promise<TreeNode[]>((resolve, reject) => setTimeout(() => (node.id === "ops" && failures++ % 2 === 0 ? reject(new Error("offline")) : resolve(people[node.id] ?? [])), 600));

const docs: TreeNode[] = [
  { id: "start", label: "시작하기", children: [{ id: "install", label: "설치" }, { id: "first-project", label: "첫 프로젝트 만들기" }] },
  { id: "guides", label: "안내서", children: [{ id: "invite", label: "팀원 초대" }, { id: "notify", label: "알림 설정" }, { id: "export", label: "내보내기" }] },
  { id: "faq", label: "자주 묻는 질문" },
];

export default function TreePage() {
  const [file, setFile] = useState<string[]>(["budget"]);
  const [open, setOpen] = useState<string[]>(["finance"]);
  const [picked, setPicked] = useState<string[]>([]);
  const [checked, setChecked] = useState<string[]>(["gangnam"]);
  const [sent, setSent] = useState<string>("");
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSent(new FormData(e.currentTarget).getAll("perm").join(", ") || "(없음)");
  };

  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Tree</h1>
        <p className="text-text-hint">폴더, 조직도, 지역처럼 단계가 있는 목록입니다. 방향키로 오가고 → / ←로 열고 닫습니다. 하나·여러 개 선택, 3상태 체크박스, 펼칠 때 불러오기를 지원합니다.</p>
      </header>

      <section className={card} aria-labelledby="h-files">
        <h2 id="h-files" className="text-base font-semibold">파일 (하나 선택, 제어)</h2>
        <Tree data-testid="files" label="파일" items={files} value={file} onValueChange={setFile} expanded={open} onExpandedChange={setOpen} style={{ maxHeight: 320, overflow: "auto" }} />
        <p className="text-sm text-text-hint">선택: <span data-testid="files-value">{file.join(", ")}</span> · 열림: <span data-testid="files-open">{open.join(", ")}</span></p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" data-testid="files-expand" onClick={() => setOpen(["design", "screens", "finance", "invoices"])}>모두 펼치기</Button>
          <Button size="sm" variant="secondary" data-testid="files-collapse" onClick={() => setOpen([])}>모두 접기</Button>
        </div>
      </section>

      <section className={card} aria-labelledby="h-multi">
        <h2 id="h-multi" className="text-base font-semibold">지역 (여러 개 선택: Shift·Ctrl/⌘)</h2>
        <Tree data-testid="regions" label="배송 지역" items={regions} selectionMode="multiple" value={picked} onValueChange={setPicked} defaultExpanded={["seoul"]} />
        <p className="text-sm text-text-hint" data-testid="regions-value">{picked.length}개 선택{picked.length ? `: ${picked.join(", ")}` : ""}</p>
      </section>

      <section className={card} aria-labelledby="h-check">
        <h2 id="h-check" className="text-base font-semibold">체크박스 (부모가 자식을 따름)</h2>
        <Tree data-testid="areas" label="알림 받을 지역" items={regions} checkboxes value={checked} onValueChange={setChecked} defaultExpanded={["seoul", "gangnam"]} />
        <p className="text-sm text-text-hint" data-testid="areas-value">{checked.join(", ") || "(없음)"}</p>
      </section>

      <section className={card} aria-labelledby="h-lazy">
        <h2 id="h-lazy" className="text-base font-semibold">조직도 (펼칠 때 불러오기)</h2>
        <Tree data-testid="org" label="조직도" items={org} loadChildren={fetchTeam} selectionMode="none" />
      </section>

      <section className={card} aria-labelledby="h-form">
        <h2 id="h-form" className="text-base font-semibold">권한 (폼 제출·초기화)</h2>
        <form className="grid gap-3" onSubmit={submit} data-testid="perm-form">
          <Field label="역할 권한" description="부모를 체크하면 하위 권한이 모두 체크됩니다.">
            <Tree data-testid="perms" items={permissions} checkboxes name="perm" defaultValue={["projects.read"]} defaultExpanded={["projects", "billing", "members"]} />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" size="sm" data-testid="perm-submit">저장</Button>
            <Button type="reset" size="sm" variant="secondary" data-testid="perm-reset">되돌리기</Button>
          </div>
          <output className="text-sm text-text-hint" data-testid="perm-sent">{sent}</output>
        </form>
      </section>

      <section className={card} aria-labelledby="h-docs">
        <h2 id="h-docs" className="text-base font-semibold">문서 목차 (선택 없음)</h2>
        <Tree data-testid="docs" label="도움말 문서" items={docs} selectionMode="none" defaultExpanded={["guides"]} />
      </section>
    </div>
  );
}
