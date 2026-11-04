// SCR-P08-1 모두의 한마디 (FN-P17): 익명 공개 글만(scope=public · 숨김 제외) 최신순. PC 3열 · 태블릿 2열 · 폰 1열.
// 정적 페이지(ISR + voices 태그). 종류 필터 · 더 보기는 components/voice/wall.tsx가 브라우저에서 처리한다(공개 페이지에서 searchParams 금지, CLAUDE.md 규칙 5).
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/common";
import { VoiceWall, type WallItem } from "@/components/voice/wall";
import { COPY } from "@/lib/copy";
import { formatShortDate } from "@/lib/format";
import { getSiteConfig } from "@/lib/repo/config";
import { getPublicVoices } from "@/lib/repo/voices";
import { VOICE_KINDS } from "@/lib/schemas/voice";

export const metadata: Metadata = { title: "모두의 한마디", description: "하이하이 사람들이 익명으로 남긴 한마디" };

export default async function VoiceWallPage() {
  const config = await getSiteConfig();
  if (!config.voice_on) {
    return (
      <main>
        <PageHeader eyebrow="VOICE" title="모두의 한마디" description={COPY.voiceOff} />
      </main>
    );
  }
  const voices = await getPublicVoices();
  const items: WallItem[] = voices.map((v) => ({ id: v.id, kind: v.kind, date: v.createdAt.slice(0, 10), dateLabel: formatShortDate(v.createdAt.slice(0, 10)), body: v.body }));

  return (
    <main>
      <PageHeader eyebrow="VOICE" title="모두의 한마디" description="익명으로 공개해도 된다고 남겨 준 이야기만 모았어요." />
      <section className="container section compact">
        <p className="voice-wall-cta">
          <Link className="button button-dark" href="/voice">
            한마디 남기기 <span aria-hidden>→</span>
          </Link>
        </p>
        <VoiceWall items={items} kinds={VOICE_KINDS} />
      </section>
    </main>
  );
}
