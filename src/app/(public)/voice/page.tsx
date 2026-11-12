// SCR-P08 한마디 작성 (FN-P16): 작성 전용 화면 — 가운데 카드(최대 560px)에 3단계 말풍선 폼만 있다. 벽은 /voice/wall(SCR-P08-1).
// voice_on이 아니면 한 줄 안내만. 정적 페이지(config 태그).
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/common";
import { VoiceForm } from "@/components/voice/voice-form";
import { COPY } from "@/lib/copy";
import { getSiteConfig } from "@/lib/repo/config";
import { VOICE_GROUP_KIND, VOICE_GROUPS } from "@/lib/schemas/voice";
import { submitVoiceFormAction } from "./actions";

export const metadata: Metadata = { title: "한마디", description: "이름 없이 남기는 하이하이의 한마디" };

export default async function VoicePage() {
  const config = await getSiteConfig();
  if (!config.voice_on) {
    return (
      <main>
        <PageHeader eyebrow="Voices" title="한마디" description={COPY.voiceOff} />
      </main>
    );
  }

  return (
    <main>
      <PageHeader eyebrow="Voices" title="한마디" description="이름은 받지 않아요. 편하게 남겨 주세요." />
      <section className="container section compact voice-write">
        <div className="voice-write-card">
          <div className="voice-write-top">
            <h2 className="voice-write-title">무슨 이야기든 좋아요</h2>
            <Link className="voice-wall-link" href="/voice/wall">
              모두의 한마디 보기
            </Link>
          </div>
          <VoiceForm kinds={VOICE_GROUPS.map((g) => ({ label: g, value: VOICE_GROUP_KIND[g] }))} action={submitVoiceFormAction} />
        </div>
      </section>
    </main>
  );
}
