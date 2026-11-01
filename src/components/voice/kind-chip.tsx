// 한마디 종류 칩: 색 + 글자 (FN-P17 · A09)
import type { VoiceKind } from "@/lib/schemas/voice";

const VOICE_KIND_CLASS: Record<VoiceKind, string> = { 건의: "suggest", 칭찬: "praise", "불편한 일": "concern", "그냥 한마디": "chat", "봉사/버킷 후기": "review" };

export function VoiceKindChip({ kind }: { kind: VoiceKind }) {
  return <span className={`voice-kind ${VOICE_KIND_CLASS[kind]}`}>{kind}</span>;
}
