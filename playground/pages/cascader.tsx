import { useState, type FormEvent } from "react";
import { Button } from "../../src/react/button";
import { Cascader, type CascaderOption } from "../../src/react/cascader";
import { Field } from "../../src/react/form";
import { Select } from "../../src/react/form";

export const title = "Cascader";

const regions: CascaderOption[] = [
  {
    value: "seoul", label: "서울", children: [
      { value: "gangnam", label: "강남구", children: [{ value: "yeoksam", label: "역삼동" }, { value: "samsung", label: "삼성동" }, { value: "daechi", label: "대치동" }] },
      { value: "mapo", label: "마포구", children: [{ value: "hapjeong", label: "합정동" }, { value: "seogyo", label: "서교동" }] },
      { value: "jongno", label: "종로구", disabled: true, children: [{ value: "sajik", label: "사직동" }] },
      { value: "songpa", label: "송파구", children: [{ value: "jamsil", label: "잠실동" }, { value: "munjeong", label: "문정동" }] },
    ],
  },
  {
    value: "busan", label: "부산", children: [
      { value: "haeundae", label: "해운대구", children: [{ value: "u-dong", label: "우동" }, { value: "jung-dong", label: "중동" }] },
      { value: "suyeong", label: "수영구", children: [{ value: "gwangan", label: "광안동" }] },
    ],
  },
  { value: "jeju", label: "제주", children: [{ value: "jeju-si", label: "제주시" }, { value: "seogwipo", label: "서귀포시" }] },
  { value: "sejong", label: "세종" },
];

const categories: CascaderOption[] = [
  {
    value: "digital", label: "디지털", children: [
      { value: "laptop", label: "노트북", children: [{ value: "ultra", label: "울트라북" }, { value: "gaming", label: "게이밍" }] },
      { value: "phone", label: "휴대폰", children: [{ value: "android", label: "안드로이드" }, { value: "ios", label: "iOS" }] },
      { value: "audio", label: "음향 기기" },
    ],
  },
  {
    value: "living", label: "생활", children: [
      { value: "kitchen", label: "주방", children: [{ value: "pan", label: "프라이팬" }, { value: "knife", label: "칼·도마" }] },
      { value: "bath", label: "욕실" },
    ],
  },
  { value: "books", label: "도서", children: [{ value: "novel", label: "소설" }, { value: "essay", label: "에세이" }, { value: "comics", label: "만화" }] },
];

const org: CascaderOption[] = [
  { value: "eng", label: "개발본부", children: [{ value: "web", label: "웹", children: [{ value: "kim", label: "김하늘" }, { value: "lee", label: "이도윤" }] }, { value: "infra", label: "인프라", children: [{ value: "park", label: "박서연" }] }] },
  { value: "design", label: "디자인실", children: [{ value: "product", label: "프로덕트", children: [{ value: "choi", label: "최유나" }] }] },
  { value: "sales", label: "영업본부", disabled: true, children: [{ value: "b2b", label: "B2B" }] },
];

const card = "grid gap-3 rounded-lg bg-surface p-5 ring";

export default function CascaderPage() {
  const [sent, setSent] = useState("");
  const [category, setCategory] = useState<string[]>(["digital", "laptop"]);
  const [owner, setOwner] = useState<string[]>([]);
  const [carrier, setCarrier] = useState("cj");
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setSent(`${data.getAll("region").join(" > ")} · ${data.get("carrier")}`);
  };

  return (
    <div className="grid max-w-3xl gap-8" style={{ paddingBottom: 240 }}>
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Cascader</h1>
        <p className="text-text-hint">여러 단계를 차례로 고르는 선택 상자입니다. 열이 옆으로 이어지고, 검색하면 경로 전체에서 찾습니다. 폰에서는 시트 안에서 한 단계씩 들어갑니다.</p>
      </header>

      <section className={card} aria-labelledby="h-ship">
        <h2 id="h-ship" className="text-base font-semibold">배송지 (폼 제출·초기화)</h2>
        <form className="grid gap-3" onSubmit={submit} data-testid="ship-form">
          <Field label="배송 지역" description="동까지 고르세요. 종로구는 지금 배송하지 않습니다.">
            <Cascader options={regions} name="region" required searchable defaultValue={["seoul", "mapo", "hapjeong"]} data-testid="ship-region" />
          </Field>
          <Field label="택배사">
            <Select name="carrier" value={carrier} onValueChange={setCarrier} options={[{ value: "cj", label: "CJ대한통운" }, { value: "post", label: "우체국" }]} />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" size="sm" data-testid="ship-submit">저장</Button>
            <Button type="reset" size="sm" variant="secondary" data-testid="ship-reset">되돌리기</Button>
          </div>
          <p className="text-sm text-text-hint">보낸 값: <output data-testid="ship-sent">{sent || "없음"}</output></p>
        </form>
      </section>

      <section className={card} aria-labelledby="h-category">
        <h2 id="h-category" className="text-base font-semibold">상품 분류 (중간 단계도 값, 제어)</h2>
        <Field label="분류" description="어느 단계에서 멈춰도 됩니다.">
          <Cascader options={categories} value={category} onValueChange={setCategory} changeOnSelect separator=" › " data-testid="category" />
        </Field>
        <p className="text-sm text-text-hint">값: <output data-testid="category-value">{category.join(",") || "없음"}</output></p>
      </section>

      <section className={card} aria-labelledby="h-owner">
        <h2 id="h-owner" className="text-base font-semibold">담당자 지정 (포인터를 올리면 펼침, 작은 크기)</h2>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-text-hint" id="owner-label">담당자</span>
          <Cascader
            aria-labelledby="owner-label"
            options={org}
            value={owner}
            onValueChange={setOwner}
            expandTrigger="hover"
            size="sm"
            placeholder="담당자 없음"
            displayRender={(labels) => labels[labels.length - 1]}
            style={{ width: 200 }}
            data-testid="owner"
          />
          <Cascader aria-label="잠긴 담당자" options={org} defaultValue={["eng", "web", "kim"]} disabled size="sm" style={{ width: 200 }} />
        </div>
        <p className="text-sm text-text-hint">값: <output data-testid="owner-value">{owner.join(",") || "없음"}</output></p>
      </section>
    </div>
  );
}
