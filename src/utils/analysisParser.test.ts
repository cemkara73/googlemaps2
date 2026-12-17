import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractActionItemsFromMarkdown,
  formatStarLabel,
  normalizeWebsiteUrl,
} from './analysisParser';

test('extractActionItemsFromMarkdown extracts items from Öncelikli Aksiyon Listesi section', () => {
  const sampleReport = `
## SEO Analizi
- Genel gözlem satırı buraya gelir.

## Öncelikli Aksiyon Listesi
1. **LocalBusiness JSON-LD** şemasını ana sayfaya ekleyin.
2. Google İşletme Profilindeki çalışma saatlerini web sitesiyle eşitleyin.
- [ ] Hizmet sayfalarına Sık Sorulan Sorular (FAQPage) bloğu ekleyin.
`;
  const items = extractActionItemsFromMarkdown(sampleReport);
  assert.equal(items.length, 3);
  assert.equal(items[0], 'LocalBusiness JSON-LD şemasını ana sayfaya ekleyin.');
  assert.equal(items[1], 'Google İşletme Profilindeki çalışma saatlerini web sitesiyle eşitleyin.');
  assert.equal(items[2], 'Hizmet sayfalarına Sık Sorulan Sorular (FAQPage) bloğu ekleyin.');
});

test('normalizeWebsiteUrl handles missing protocol and rejects invalid schemes', () => {
  assert.equal(normalizeWebsiteUrl('ornekisletme.com'), 'https://ornekisletme.com/');
  assert.equal(normalizeWebsiteUrl('https://sub.ornek.com.tr/hakkimizda'), 'https://sub.ornek.com.tr/hakkimizda');
  assert.equal(normalizeWebsiteUrl('javascript:alert(1)'), null);
  assert.equal(normalizeWebsiteUrl('gecersiz'), null);
});

test('formatStarLabel maps ratings cleanly', () => {
  assert.equal(formatStarLabel(5), '5 / 5 · Çok Olumlu');
  assert.equal(formatStarLabel(1), '1 / 5 · Kritik Şikayet');
});
