import { useState, type FormEvent } from "react";
import { Button } from "../../src/react/button";
import { Field } from "../../src/react/form";
import { Transfer, type TransferOption } from "../../src/react/transfer";

export const title = "Transfer";

const members: TransferOption[] = [
  { value: "kim", label: "김하늘", description: "프론트엔드" },
  { value: "lee", label: "이도윤", description: "백엔드" },
  { value: "park", label: "박서연", description: "휴가 중", disabled: true },
  { value: "choi", label: "최유나", description: "디자인" },
  { value: "seo", label: "서지민", description: "데이터" },
  { value: "jung", label: "정민호", description: "운영" },
  { value: "han", label: "한지우", description: "고객 지원" },
  { value: "yoon", label: "윤아린", description: "마케팅" },
];

const columns: TransferOption[] = ["주문 번호", "고객", "상품", "수량", "금액", "결제 수단", "상태", "주문일", "배송지"].map((c) => ({ value: c, label: c }));

const card = "grid gap-3 rounded-lg bg-surface p-5 ring";

export default function TransferPage() {
  const [sent, setSent] = useState("");
  const [cols, setCols] = useState(["주문 번호", "고객", "금액", "상태"]);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSent(new FormData(e.currentTarget).getAll("members").join(","));
  };
  return (
    <div className="grid max-w-3xl gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Transfer</h1>
        <p className="text-text-hint">두 목록 사이로 항목을 옮깁니다. 양쪽 검색(초성), 모두 선택, 이름 있는 옮기기 버튼, 오른쪽 순서 바꾸기.</p>
      </header>

      <section className={card} aria-labelledby="h-members">
        <h2 id="h-members" className="text-base font-semibold">프로젝트 멤버 (폼 제출·초기화)</h2>
        <form className="grid gap-3" onSubmit={submit} data-testid="members-form">
          <Field label="멤버" description="휴가 중인 사람은 옮길 수 없습니다.">
            <Transfer options={members} name="members" defaultValue={["kim", "choi"]} titles={["팀원", "프로젝트 멤버"]} data-testid="members" />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" size="sm" data-testid="members-submit">저장</Button>
            <Button type="reset" size="sm" variant="secondary" data-testid="members-reset">되돌리기</Button>
          </div>
          <p className="text-sm text-text-hint">보낸 값: <output data-testid="members-sent">{sent || "없음"}</output></p>
        </form>
      </section>

      <section className={card} aria-labelledby="h-cols">
        <h2 id="h-cols" className="text-base font-semibold">주문 표의 열 (오른쪽 순서 바꾸기)</h2>
        <Transfer
          label="표시할 열"
          options={columns}
          value={cols}
          onValueChange={setCols}
          titles={["숨긴 열", "보이는 열"]}
          sortable
          searchable={false}
          data-testid="columns"
          style={{ ["--transfer-h" as string]: "320px" }}
        />
        <p className="text-sm text-text-hint">열 순서: <output data-testid="columns-value">{cols.join(",")}</output></p>
      </section>
    </div>
  );
}
