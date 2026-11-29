import { useState, type CSSProperties } from "react";
import { Avatar, AvatarGroup } from "../../src/react/avatar";
import { Skeleton } from "../../src/react/skeleton";
import { Progress, Spinner } from "../../src/react/progress";
import { Button } from "../../src/react/button";

export const title = "Avatar · Skeleton · Progress";

// Demo pictures are inline SVG, so the page needs no network.
const picture = (hue: number) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="hsl(${hue} 45% 62%)"/><circle cx="20" cy="16" r="7" fill="hsl(${hue} 40% 92%)"/><path d="M6 40a14 14 0 0 1 28 0z" fill="hsl(${hue} 40% 92%)"/></svg>`)}`;

const team = [
  { name: "김민수", src: picture(210) },
  { name: "이서연" },
  { name: "Jane Doe", src: picture(150) },
  { name: "박지훈", src: "/missing/avatar-jihoon.png" },
  { name: "최유진" },
  { name: "Alex Kim", src: picture(20) },
  { name: "정하늘" },
];

export default function AvatarPage() {
  const [upload, setUpload] = useState(40);
  const [loading, setLoading] = useState(true);
  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Avatar · Skeleton · Progress</h1>
        <p className="text-text-hint">사진이 없거나 불러오지 못하면 이니셜로 바뀌는 아바타, 불러오는 동안의 자리 표시, 진행률과 스피너.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="avatar-h">
        <h2 id="avatar-h" className="text-title font-semibold">Avatar</h2>
        <div className="flex flex-wrap items-center gap-3" data-testid="avatars">
          <Avatar size="sm" name="김민수" src={picture(210)} />
          <Avatar name="이서연" />
          <Avatar size="lg" name="Jane Doe" src={picture(150)} />
          <Avatar size="xl" name="박지훈" src="/missing/avatar-jihoon.png" data-testid="broken" />
          <Avatar size="lg" />
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <AvatarGroup max={4} aria-label="프로젝트 참여자" data-testid="group">
            {team.map((m) => <Avatar key={m.name} {...m} />)}
          </AvatarGroup>
          <AvatarGroup max={3} size="sm" aria-label="일정 참석자">
            {team.slice(0, 5).map((m) => <Avatar key={m.name} {...m} />)}
          </AvatarGroup>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="skeleton-h">
        <div className="flex items-center justify-between gap-4">
          <h2 id="skeleton-h" className="text-title font-semibold">Skeleton</h2>
          <Button variant="secondary" size="sm" onClick={() => setLoading((l) => !l)}>{loading ? "내용 보기" : "다시 불러오기"}</Button>
        </div>
        <div className="grid gap-3 rounded-lg border border-line bg-surface p-4" aria-busy={loading} aria-live="polite" data-testid="card">
          {loading ? (
            <>
              <div className="flex items-center gap-3">
                <Skeleton variant="circle" style={{ width: 40 }} />
                <div className="grid flex-1 gap-1">
                  <Skeleton style={{ width: "40%" }} />
                  <Skeleton className="text-sm" style={{ width: "25%" }} />
                </div>
              </div>
              <Skeleton variant="rect" style={{ height: 120 }} />
              <Skeleton />
              <Skeleton style={{ width: "70%" }} />
            </>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <Avatar size="lg" name="이서연" />
                <div className="grid">
                  <p className="font-semibold">이서연</p>
                  <p className="text-sm text-text-hint">3분 전 · 디자인 팀</p>
                </div>
              </div>
              <div className="rounded-md bg-accent-soft" style={{ height: 120 }} />
              <p>다음 주 출시 일정을 정리했습니다. 확인 후 의견 남겨 주세요.</p>
              <p className="text-text-hint">첨부 파일 2개</p>
            </>
          )}
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="progress-h">
        <h2 id="progress-h" className="text-title font-semibold">Progress</h2>
        <div className="grid gap-2">
          <div className="flex items-center justify-between text-sm"><span id="upload-label">파일 업로드</span><span className="text-text-hint tabular-nums">{upload}%</span></div>
          <Progress value={upload} aria-labelledby="upload-label" data-testid="upload" />
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setUpload((u) => Math.max(0, u - 20))}>−20%</Button>
            <Button variant="secondary" size="sm" onClick={() => setUpload((u) => Math.min(100, u + 20))}>+20%</Button>
          </div>
        </div>
        <div className="grid gap-2">
          <span className="text-sm" id="sync-label">동기화 준비 중</span>
          <Progress aria-labelledby="sync-label" data-testid="sync" />
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <span className="inline-flex items-center gap-2 text-sm"><Progress variant="circle" value={upload} label="저장 공간 사용량" data-testid="ring" /> 저장 공간 {upload}%</span>
          <span className="inline-flex items-center gap-2 text-sm"><Progress variant="circle" label="결제 확인 중" style={{ "--progress-size": "32px" } as CSSProperties} /> 결제 확인 중</span>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="spinner-h">
        <h2 id="spinner-h" className="text-title font-semibold">Spinner</h2>
        <div className="flex flex-wrap items-center gap-6">
          <Spinner size="sm" data-testid="spinner" />
          <Spinner />
          <Spinner size="lg" label="알림 불러오는 중" />
          <span className="inline-flex items-center gap-2 text-sm text-text-hint"><Spinner size="sm" label="일정 동기화 중" /> 일정 동기화 중…</span>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="sizes-h">
        <h2 id="sizes-h" className="text-title font-semibold">크기 맞추기</h2>
        <div className="flex flex-wrap items-center gap-4" data-testid="skeleton-sizes">
          {(["sm", "md", "lg", "xl"] as const).map((s) => <Skeleton key={s} variant="circle" size={s} data-size={s} />)}
          <Skeleton variant="rect" size="lg" data-size="rect-lg" />
        </div>
        <div className="flex flex-wrap items-center gap-4" data-testid="ring-sizes">
          {(["sm", "md", "lg"] as const).map((s) => <Progress key={s} variant="circle" value={60} size={s} label={`내보내기 ${s}`} data-size={s} />)}
        </div>
      </section>
    </div>
  );
}
