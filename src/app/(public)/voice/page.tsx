// SCR-P08 한마디 작성 (FN-P16) — D-09(2026-11-16) 대화방: 연한 초록 판 하나가 메신저 화면(머리 줄 + 말풍선 + 아래 입력 줄). 벽은 /voice/wall(SCR-P08-1).
// 묻는 순서(어떤 얘기 → 누가 볼지 → 내용)와 익명 원칙은 그대로다.
// voice_on이 아니면 한 줄 안내만. 정적 페이지(config 태그).
import type { Metadata } from "next";
import Image from "next/image";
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
        <PageHeader eyebrow="VOICE" title="한마디" description={COPY.voiceOff} />
      </main>
    );
  }

  return (
    <main>
      <section className="container section voice-write">
        <div className="voice-room">
          <header className="voice-room-head">
            <span className="voice-room-avatar" aria-hidden>
              <Image src="/images/hihigh-original-hand.png" alt="" width={28} height={26} />
            </span>
            <div className="voice-room-title">
              <h1>한마디</h1>
              <p>이름은 받지 않아요. 편하게 남겨 주세요.</p>
            </div>
            <Link className="voice-wall-link" href="/voice/wall">
              모두의 한마디 보기 <span aria-hidden>→</span>
            </Link>
          </header>
          <VoiceForm kinds={VOICE_GROUPS.map((g) => ({ label: g, value: VOICE_GROUP_KIND[g] }))} action={submitVoiceFormAction} />
        </div>
      </section>
    </main>
  );
}
