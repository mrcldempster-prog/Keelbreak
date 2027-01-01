// Browser-native Commander Radio Voiceover (Web Speech API + shared audio radio chirp)
import { audio } from "./audio";

export class CommanderVoice {
  private enabled = true;
  private volume = 0.7;
  private voice: SpeechSynthesisVoice | null = null;
  private lastLine: string | null = null;
  private speaking = false;
  private lineTimer: number | null = null;
  private onChange: (() => void) | null = null;
  private readonly onVoicesChanged = () => this.pickVoice();

  constructor(onChange?: () => void) {
    this.onChange = onChange || null;
    this.pickVoice();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener?.("voiceschanged", this.onVoicesChanged);
    }
  }

  public setPreferences(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
    if (!enabled) {
      this.stopSpeechOnly();
    }
  }

  public getCurrentLine(): string | null {
    return this.lastLine;
  }

  public isSpeaking(): boolean {
    return this.speaking;
  }

  public speak(text: string, priority = false): void {
    const clean = text.trim();
    if (!clean) return;
    this.lastLine = clean;
    this.speaking = this.enabled;
    this.onChange?.();

    if (this.lineTimer !== null) {
      window.clearTimeout(this.lineTimer);
      this.lineTimer = null;
    }

    // Keep subtitle readable even if voice synthesis is muted or unavailable
    const holdMs = Math.max(3800, Math.min(7200, clean.length * 68));
    this.lineTimer = window.setTimeout(() => {
      this.speaking = false;
      this.lastLine = null;
      this.onChange?.();
    }, holdMs);

    if (!this.enabled || typeof window === "undefined") return;

    this.playRadioChirp(priority ? 1320 : 980);

    if (!("speechSynthesis" in window)) return;
    try {
      const synth = window.speechSynthesis;
      if (priority || synth.speaking) {
        synth.cancel();
      }
      if (!this.voice) this.pickVoice();
      const utt = new SpeechSynthesisUtterance(clean);
      if (this.voice) utt.voice = this.voice;
      utt.rate = 1.02;
      utt.pitch = 0.86;
      utt.volume = Math.max(0.15, Math.min(1, this.volume));
      utt.onstart = () => {
        this.speaking = true;
        this.onChange?.();
      };
      utt.onend = () => {
        this.speaking = false;
        this.playRadioChirp(740, 0.045);
        this.onChange?.();
      };
      utt.onerror = () => {
        this.speaking = false;
        this.onChange?.();
      };
      synth.speak(utt);
    } catch {
      this.speaking = false;
    }
  }

  public cancel(): void {
    this.stopSpeechOnly();
    if (this.lineTimer !== null) {
      window.clearTimeout(this.lineTimer);
      this.lineTimer = null;
    }
    this.lastLine = null;
    this.speaking = false;
    this.onChange?.();
  }

  public dispose(): void {
    this.cancel();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.removeEventListener?.("voiceschanged", this.onVoicesChanged);
    }
  }

  private stopSpeechOnly(): void {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    this.speaking = false;
  }

  private pickVoice(): void {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      const voices = window.speechSynthesis.getVoices();
      if (!voices.length) return;
      const en = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
      const preferred =
        en.find((v) => /daniel|george|ryan|guy|david|james|mark|arthur|uk|gb/i.test(v.name)) ||
        en.find((v) => /samantha|alex|aria|jenny|en-us/i.test(v.name)) ||
        en[0] ||
        voices[0];
      this.voice = preferred || null;
    } catch {
      // ignore
    }
  }

  private playRadioChirp(freq: number, dur = 0.065): void {
    if (this.volume <= 0.02) return;
    audio.playRadioChirp(freq, dur);
  }
}
