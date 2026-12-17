import type { BusinessProfile } from '../types';

export function createEmptyBusinessProfile(): BusinessProfile {
  return {
    businessName: '',
    address: '',
    websiteUrl: '',
    phone: '',
    whatsapp: '',
    email: '',
    metaUrl: '',
    xUrl: '',
    pinterestUrl: '',
    tiktokUrl: '',
    linkedinUrl: '',
    foundedDate: '',
    serviceSubject: '',
    serviceArea: '',
    mission: '',
    vision: '',
    employees: '',
    detailedServices: '',
    workingHours: '',
    brandToneNotes: '',
    uniqueValueProps: '',
    faqNotes: '',
  };
}

export function generateBusinessMarkdown(profile: BusinessProfile): string {
  const clean = (value: string) => value.trim() || 'Belirtilmedi';

  return [
    `# ${profile.businessName.trim() || 'İşletme Profili'}`,
    '',
    '## Temel İşletme Bilgileri',
    `- **İşletme Adı:** ${clean(profile.businessName)}`,
    `- **Kuruluş Tarihi:** ${clean(profile.foundedDate)}`,
    `- **İşletme Hizmet Konusu:** ${clean(profile.serviceSubject)}`,
    `- **Hizmet Alanı / Bölgesi:** ${clean(profile.serviceArea)}`,
    `- **Yerleşke / Açık Adres:** ${clean(profile.address)}`,
    `- **Çalışma Saatleri ve Hizmet Politikası:** ${clean(profile.workingHours)}`,
    '',
    '## İletişim ve Sosyal Medya',
    `- **Web Adresi:** ${clean(profile.websiteUrl)}`,
    `- **Telefon:** ${clean(profile.phone)}`,
    `- **WhatsApp:** ${clean(profile.whatsapp)}`,
    `- **E-posta:** ${clean(profile.email)}`,
    `- **Meta (Facebook / Instagram):** ${clean(profile.metaUrl)}`,
    `- **X (Twitter):** ${clean(profile.xUrl)}`,
    `- **Pinterest:** ${clean(profile.pinterestUrl)}`,
    `- **TikTok:** ${clean(profile.tiktokUrl)}`,
    `- **LinkedIn / Diğer:** ${clean(profile.linkedinUrl)}`,
    '',
    '## Misyon',
    clean(profile.mission),
    '',
    '## Vizyon',
    clean(profile.vision),
    '',
    '## Çalışanlar ve Ekip Yapısı',
    clean(profile.employees),
    '',
    '## Verilen Hizmetin Detaylı Açıklaması',
    clean(profile.detailedServices),
    '',
    '## Öne Çıkan Farklar ve Değer Önerisi',
    clean(profile.uniqueValueProps),
    '',
    '## Marka İletişim Tonu ve Müşteri Sözü',
    clean(profile.brandToneNotes),
    '',
    '## Sık Sorulan Sorular ve Önemli Notlar',
    clean(profile.faqNotes),
    '',
  ].join('\n');
}

export function generateTemplateMarkdown(): string {
  return [
    '# İşletme Adınız',
    '',
    '## Temel İşletme Bilgileri',
    '- **İşletme Adı:** Örnek Kahve & Fırın Atölyesi',
    '- **Kuruluş Tarihi:** 2019',
    '- **İşletme Hizmet Konusu:** Nitelikli kahve kavurma ve ekşi mayalı artizan fırın',
    '- **Hizmet Alanı / Bölgesi:** Kadıköy, Moda ve çevresi (İstanbul Anadolu Yakası)',
    '- **Yerleşke / Açık Adres:** Caferağa Mah. Örnek Sok. No:12, Kadıköy / İstanbul',
    '- **Çalışma Saatleri ve Hizmet Politikası:** Her gün 08:00 - 22:00, gel-al ve masa servisi',
    '',
    '## İletişim ve Sosyal Medya',
    '- **Web Adresi:** https://ornekisletme.com',
    '- **Telefon:** +90 216 000 00 00',
    '- **WhatsApp:** +90 530 000 00 00',
    '- **E-posta:** merhaba@ornekisletme.com',
    '- **Meta (Facebook / Instagram):** https://instagram.com/ornekisletme',
    '- **X (Twitter):** https://x.com/ornekisletme',
    '- **Pinterest:** https://pinterest.com/ornekisletme',
    '- **TikTok:** https://tiktok.com/@ornekisletme',
    '- **LinkedIn / Diğer:** ',
    '',
    '## Misyon',
    'Her sabah taze kavrulmuş çekirdekler ve katkısız ekşi mayalı ürünlerle mahallemize samimi bir buluşma alanı sunmak.',
    '',
    '## Vizyon',
    'Bölgenin en güvenilen ve sürdürülebilir tedarik zincirine sahip bağımsız kahve ve fırın markası olmak.',
    '',
    '## Çalışanlar ve Ekip Yapısı',
    '2 baş barista, 2 ekşi maya ustası ve 4 servis uzmanından oluşan aile sıcaklığında bir ekibiz.',
    '',
    '## Verilen Hizmetin Detaylı Açıklaması',
    'Günlük taze kavrulmuş tek kökenli filtre kahveler, özel espresso harmanları, 36 saat fermente ekşi mayalı ekmekler, vegan tatlı seçenekleri ve kurumsal toplantı ikram kutuları hazırlıyoruz.',
    '',
    '## Öne Çıkan Farklar ve Değer Önerisi',
    'Tüm ürünler katkı maddesiz günlük üretilir; glutensiz ve bitkisel süt alternatifleri her zaman bulunur.',
    '',
    '## Marka İletişim Tonu ve Müşteri Sözü',
    'İçten, mahalle sıcaklığında, abartısız ve çözüm odaklı bir dil kullanırız. Memnun kalmadığınız bir içeceği anında yenileriz.',
    '',
    '## Sık Sorulan Sorular ve Önemli Notlar',
    'Evcil hayvan dostuyuz. Hafta içi çalışma masalarımızda yüksek hızlı Wi-Fi ve priz mevcuttur.',
    '',
  ].join('\n');
}

function normalizeExtractedValue(val: string | undefined): string {
  if (!val) return '';
  const cleaned = val.replace(/^\*{1,2}\s*|\s*\*{1,2}$/g, '').trim();
  if (cleaned.toLocaleLowerCase('tr-TR') === 'belirtilmedi' || cleaned === '-') return '';
  return cleaned;
}

export function parseBusinessMarkdown(markdown: string): Partial<BusinessProfile> {
  const result: Partial<BusinessProfile> = {};
  if (!markdown || !markdown.trim()) return result;

  const lines = markdown.split(/\r?\n/);

  // H1 title fallback for business name
  const h1Line = lines.find((line) => /^#\s+/.test(line.trim()));
  if (h1Line) {
    const title = h1Line.trim().replace(/^#\s+/, '').trim();
    if (title && title.toLocaleLowerCase('tr-TR') !== 'işletme profili') {
      result.businessName = title;
    }
  }

  const labelMap: Array<{ keyPrefix: string[]; field: keyof BusinessProfile }> = [
    { keyPrefix: ['işletme adı'], field: 'businessName' },
    { keyPrefix: ['kuruluş tarihi'], field: 'foundedDate' },
    { keyPrefix: ['işletme hizmet konusu', 'hizmet konusu'], field: 'serviceSubject' },
    { keyPrefix: ['hizmet alanı / bölgesi', 'hizmet alanı'], field: 'serviceArea' },
    { keyPrefix: ['yerleşke / açık adres', 'yerleşke adresi', 'işletme adresi', 'adres'], field: 'address' },
    { keyPrefix: ['çalışma saatleri'], field: 'workingHours' },
    { keyPrefix: ['web adresi', 'web sitesi adresi', 'web sitesi'], field: 'websiteUrl' },
    { keyPrefix: ['telefon'], field: 'phone' },
    { keyPrefix: ['whatsapp'], field: 'whatsapp' },
    { keyPrefix: ['e-posta', 'eposta'], field: 'email' },
    { keyPrefix: ['meta'], field: 'metaUrl' },
    { keyPrefix: ['x (twitter)', 'x'], field: 'xUrl' },
    { keyPrefix: ['pinterest'], field: 'pinterestUrl' },
    { keyPrefix: ['tiktok'], field: 'tiktokUrl' },
    { keyPrefix: ['linkedin'], field: 'linkedinUrl' },
  ];

  let currentSection: keyof BusinessProfile | null = null;
  const sectionBuffers: Partial<Record<keyof BusinessProfile, string[]>> = {};

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (/^##\s+/.test(trimmed)) {
      const heading = trimmed.replace(/^##\s+/, '').toLocaleLowerCase('tr-TR');
      if (heading.includes('misyon')) currentSection = 'mission';
      else if (heading.includes('vizyon')) currentSection = 'vision';
      else if (heading.includes('çalışan') || heading.includes('ekip')) currentSection = 'employees';
      else if (heading.includes('detaylı açıklama') || heading.includes('verilen hizmet')) {
        currentSection = 'detailedServices';
      } else if (heading.includes('öne çıkan') || heading.includes('değer önerisi')) {
        currentSection = 'uniqueValueProps';
      } else if (heading.includes('iletişim tonu') || heading.includes('müşteri sözü')) {
        currentSection = 'brandToneNotes';
      } else if (heading.includes('sık sorulan') || heading.includes('önemli not')) {
        currentSection = 'faqNotes';
      } else {
        currentSection = null;
      }
      continue;
    }

    let matchedLabel = false;
    const bulletLine = trimmed.match(/^[-*]\s+(.+)$/);
    if (bulletLine) {
      const stripped = bulletLine[1].replace(/\*\*/g, '');
      const colonIdx = stripped.indexOf(':');
      if (colonIdx > 0) {
        const rawKey = stripped.slice(0, colonIdx).trim().toLocaleLowerCase('tr-TR');
        const rawVal = stripped.slice(colonIdx + 1).trim();
        for (const entry of labelMap) {
          if (entry.keyPrefix.some((prefix) => rawKey === prefix || rawKey.startsWith(`${prefix} (`) || rawKey.startsWith(`${prefix} ve`))) {
            const val = normalizeExtractedValue(rawVal);
            if (val) result[entry.field] = val;
            matchedLabel = true;
            break;
          }
        }
      }
    }

    if (!matchedLabel && currentSection && trimmed && !/^#\s+/.test(trimmed)) {
      if (!sectionBuffers[currentSection]) {
        sectionBuffers[currentSection] = [];
      }
      sectionBuffers[currentSection]!.push(rawLine);
    }
  }

  for (const [key, buf] of Object.entries(sectionBuffers) as Array<
    [keyof BusinessProfile, string[]]
  >) {
    const joined = normalizeExtractedValue(buf.join('\n'));
    if (joined) {
      result[key] = joined;
    }
  }

  return result;
}

export function validateBusinessProfile(
  profile: BusinessProfile
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!profile.businessName.trim()) {
    errors.businessName = 'İşletme adı zorunludur.';
  }
  if (!profile.serviceSubject.trim()) {
    errors.serviceSubject = 'İşletme hizmet konusu zorunludur.';
  }
  if (!profile.address.trim()) {
    errors.address = 'Yerleşke / açık adres zorunludur.';
  }
  if (!profile.detailedServices.trim()) {
    errors.detailedServices = 'Verilen hizmetin kısa veya detaylı açıklaması zorunludur.';
  }
  if (profile.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())) {
    errors.email = 'Geçerli bir e-posta adresi girin.';
  }

  return errors;
}

export function calculateProfileCompleteness(
  profile: BusinessProfile,
  rawMarkdown: string
): { filledCount: number; totalCount: number; percent: number; hasContext: boolean; missingCore: string[] } {
  const trackedFields: Array<{ key: keyof BusinessProfile; label: string; core?: boolean }> = [
    { key: 'businessName', label: 'İşletme Adı', core: true },
    { key: 'address', label: 'Yerleşke Adresi', core: true },
    { key: 'serviceSubject', label: 'Hizmet Konusu', core: true },
    { key: 'serviceArea', label: 'Hizmet Alanı' },
    { key: 'foundedDate', label: 'Kuruluş Tarihi' },
    { key: 'websiteUrl', label: 'Web Sitesi' },
    { key: 'phone', label: 'Telefon' },
    { key: 'whatsapp', label: 'WhatsApp' },
    { key: 'email', label: 'E-posta' },
    { key: 'mission', label: 'Misyon' },
    { key: 'vision', label: 'Vizyon' },
    { key: 'employees', label: 'Çalışanlar' },
    { key: 'detailedServices', label: 'Detaylı Hizmet Açıklaması', core: true },
    { key: 'brandToneNotes', label: 'Marka İletişim Tonu' },
  ];

  const filledCount = trackedFields.filter((f) => Boolean(profile[f.key]?.trim())).length;
  const totalCount = trackedFields.length;
  const percent = Math.round((filledCount / totalCount) * 100);
  const missingCore = trackedFields
    .filter((f) => f.core && !profile[f.key]?.trim())
    .map((f) => f.label);

  const hasContext = rawMarkdown.trim().length >= 40 || filledCount >= 3;

  return { filledCount, totalCount, percent, hasContext, missingCore };
}
