// SCR-P08 한마디 · 대나무숲 (FN-P16 제출, FN-P17 공개 벽). voice_on이 아니면 한 줄 안내만.
// 정적 페이지(ISR + voices 태그). 종류 필터 · 더 보기는 components/voice/wall.tsx가 브라우저에서 처리한다.
import type { Metadata } from "next";
import { PageHeader } from "@/components/common";
import { VoiceForm } from "@/components/voice/voice-form";
import { VoiceWall, type WallItem } from "@/components/voice/wall";
import { COPY } from "@/lib/copy";
import { formatShortDate } from "@/lib/format";
import { getSiteConfig } from "@/lib/repo/config";
import { getPublicVoices } from "@/lib/repo/voices";
import { VOICE_GROUP_KIND, VOICE_GROUPS } from "@/lib/schemas/voice";
import { submitVoiceFormAction } from "./actions";

export const metadata: Metadata = { title: "한마디", description: "이름 없이 남기는 하이하이의 한마디" };

export default async function VoicePage() {
  const config = await getSiteConfig();
  if (!config.voice_on) {
    return (
      <main>
        <PageHeader eyebrow="VOICE" title="한마디" description={COPY.voiceOff} />
      </main>
    );
  }
  const voices = await getPublicVoices();
  const items: WallItem[] = voices.map((v) => ({ id: v.id, kind: v.kind, date: v.createdAt.slice(0, 10), dateLabel: formatShortDate(v.createdAt.slice(0, 10)), body: v.body }));

  return (
    <main>
      <PageHeader eyebrow="VOICE" title="한마디" description="이름은 받지 않아요. 편하게 남겨 주세요." />
      <section className="container section compact voice-page">
        <VoiceForm kinds={VOICE_GROUPS.map((g) => ({ label: g, value: VOICE_GROUP_KIND[g] }))} action={submitVoiceFormAction} />
        <VoiceWall items={items} />
      </section>
    </main>
  );
}
