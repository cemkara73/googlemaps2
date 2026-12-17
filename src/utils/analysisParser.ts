/**
 * Markdown raporlarından uygulanabilir aksiyon maddelerini ve kaynakları temizleyen saf fonksiyonlar.
 */

export function extractActionItemsFromMarkdown(markdown: string, maxItems = 8): string[] {
  if (!markdown || !markdown.trim()) return [];

  const lines = markdown.split(/\r?\n/);
  const items: string[] = [];
  let inActionSection = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (/^#{1,3}\s+/.test(line)) {
      const headingText = line.replace(/^#{1,3}\s+/, '').toLowerCase();
      inActionSection =
        headingText.includes('aksiyon') ||
        headingText.includes('öneri') ||
        headingText.includes('yapılacak') ||
        headingText.includes('yol haritası') ||
        headingText.includes('adım');
      continue;
    }

    if (inActionSection) {
      const bulletMatch = line.match(/^(?:[-*•]|\d+[.)])\s+(?:\[[ xX]\]\s*)?(.+)$/);
      if (bulletMatch) {
        const cleaned = cleanMarkdownInline(bulletMatch[1]);
        if (cleaned.length >= 8) {
          items.push(cleaned);
          if (items.length >= maxItems) break;
        }
      }
    }
  }

  // Eğer özel bir aksiyon başlığı yoksa tüm rapordaki ilk madde işaretli önerileri topla
  if (items.length === 0) {
    for (const rawLine of lines) {
      const line = rawLine.trim();
      const bulletMatch = line.match(/^(?:[-*•]|\d+[.)])\s+(?:\[[ xX]\]\s*)?(.+)$/);
      if (bulletMatch) {
        const cleaned = cleanMarkdownInline(bulletMatch[1]);
        if (cleaned.length >= 12) {
          items.push(cleaned);
          if (items.length >= Math.min(maxItems, 5)) break;
        }
      }
    }
  }

  return items;
}

export function cleanMarkdownInline(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeWebsiteUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function formatStarLabel(rating: number): string {
  const clamped = Math.max(1, Math.min(5, Math.round(rating)));
  if (clamped === 5) return '5 / 5 · Çok Olumlu';
  if (clamped === 4) return '4 / 5 · Olumlu';
  if (clamped === 3) return '3 / 5 · Nötr / Gelişime Açık';
  if (clamped === 2) return '2 / 5 · Olumsuz';
  return '1 / 5 · Kritik Şikayet';
}
