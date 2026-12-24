declare module "kokoro-js" {
  export class KokoroTTS {
    static from_pretrained(
      modelId: string,
      opts?: { dtype?: string; device?: string },
    ): Promise<{
      generate: (text: string, opts: { voice: string; speed: number }) =>
        Promise<{ audio: Float32Array; sampling_rate: number }>;
    }>;
  }
}
declare module "lamejs";
