export function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY')) {
    return {
      status: 503,
      message: 'Sunucuda GEMINI_API_KEY yapılandırılmamış. Lütfen Ayarlar > Secrets panelinden anahtarı kontrol edin.',
    };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API anahtarı geçersiz veya yetkisiz. Lütfen Ayarlar > Secrets panelinden anahtarınızı kontrol edin.',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API kullanım kotası geçici olarak doldu. Lütfen kısa bir süre sonra tekrar deneyin.',
    };
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return {
      status: 503,
      message: 'Yapay zeka modeli şu an geçici yoğunluk yaşıyor (503). Lütfen birkaç saniye sonra tekrar deneyin.',
    };
  }
  // The raw message can contain stack paths or upstream details; it is logged
  // on the server, never sent to the browser.
  return {
    status: 500,
    message: 'Yapay zeka servisi ile iletişim kurulurken beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.',
  };
}
