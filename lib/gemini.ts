import { GoogleGenAI } from '@google/genai';
import { GEMINI_MODEL, SYSTEM_INSTRUCTION } from './talimat.ts';
import type { GroundedPlace, GroundedSource } from '../src/types.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY ortam değişkeni tanımlı değil.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface ReviewReplyPayload {
  reviewText: string;
  rating: number;
  reviewerName?: string;
  tone: 'samimi' | 'kurumsal' | 'cozum' | 'kisa';
  customNote?: string;
  businessMarkdown?: string;
  placeName?: string;
}

export interface ReviewReplyResponse {
  reply: string;
  sentiment: 'Olumlu' | 'Nötr' | 'Olumsuz';
  keyTopics: string[];
  suggestedTask?: string;
}

const TONE_DESCRIPTIONS: Record<ReviewReplyPayload['tone'], string> = {
  samimi:
    'İçten, sıcak, samimi ve insan odaklı bir ton kullan; misafirperver ve doğal bir Türkçe ile yanıtla.',
  kurumsal:
    'Kibar, güven verici ve profesyonel ama yine de insani ve sıcak bir üslup kullan.',
  cozum:
    'Empatik, sorumluluk alan ve hızlı çözüm sunan bir dil kullan; işletmenin iletişim bilgisi varsa doğrudan ulaşmaya davet et.',
  kisa:
    'Kısa (2-3 cümle), öz, içten ve yüksek etkili bir teşekkür veya çözüm mesajı yaz.',
};

export async function generateReviewReply(
  payload: ReviewReplyPayload
): Promise<ReviewReplyResponse> {
  const ai = getGeminiClient();

  const businessSection = payload.businessMarkdown?.trim()
    ? `İşletme Profili (MD):\n${payload.businessMarkdown.trim()}`
    : `İşletme Adı: ${payload.placeName || 'Belirtilmedi'} (Detaylı MD profili henüz eklenmemiş; genel ve güvenli ifadeler kullan, uydurma bilgi verme.)`;

  const prompt = [
    businessSection,
    '',
    'Müşteri Yorumu Bilgileri:',
    `- Müşteri: ${payload.reviewerName?.trim() || 'Misafir'}`,
    `- Verilen Puan: ${payload.rating} / 5`,
    `- Yorum Metni: "${payload.reviewText.trim()}"`,
    `- İstenen Yanıt Üslubu: ${TONE_DESCRIPTIONS[payload.tone]}`,
    payload.customNote?.trim()
      ? `- İşletme Sahibinin Özel Notu: ${payload.customNote.trim()}`
      : '',
    '',
    'Yukarıdaki Google Maps yorumuna doğrudan kopyalanıp yayınlanabilecek Türkçe bir yanıt hazırla.',
    'Ayrıca yorumun duygu durumunu (Olumlu, Nötr veya Olumsuz), öne çıkan 2-4 kısa konuyu ve eğer operasyonel bir iyileştirme veya müşteri takibi gerekiyorsa Google Tasks için kısa bir aksiyon görevi önerisi üret (gerekmiyorsa boş bırak).',
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: prompt,
    system_instruction: SYSTEM_INSTRUCTION,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reply: {
            type: 'string',
            description: 'Google Maps yorumuna doğrudan yapıştırılacak samimi Türkçe yanıt metni.',
          },
          sentiment: {
            type: 'string',
            enum: ['Olumlu', 'Nötr', 'Olumsuz'],
            description: 'Yorumun genel duygu durumu.',
          },
          keyTopics: {
            type: 'array',
            items: { type: 'string' },
            description: 'Yorumda öne çıkan 2-4 kısa konu başlığı.',
          },
          suggestedTask: {
            type: 'string',
            description:
              'Varsa işletmenin iç ekibi için Google Tasks aksiyon görevi önerisi, yoksa boş string.',
          },
        },
        required: ['reply', 'sentiment', 'keyTopics'],
      },
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('Model yanıt üretemedi. Lütfen tekrar deneyin.');
  }

  const parsed = JSON.parse(rawText) as ReviewReplyResponse;
  return {
    reply: (parsed.reply || '').trim(),
    sentiment: parsed.sentiment || (payload.rating >= 4 ? 'Olumlu' : payload.rating === 3 ? 'Nötr' : 'Olumsuz'),
    keyTopics: Array.isArray(parsed.keyTopics) ? parsed.keyTopics.slice(0, 5) : [],
    suggestedTask: parsed.suggestedTask?.trim() || undefined,
  };
}

export interface CompetitorAnalysisPayload {
  businessName: string;
  address?: string;
  serviceSubject?: string;
  serviceArea?: string;
  rating?: number;
  userRatingCount?: number;
  latitude?: number;
  longitude?: number;
  businessMarkdown?: string;
  nearbyCompetitors?: Array<{
    displayName: string;
    formattedAddress?: string;
    rating?: number;
    userRatingCount?: number;
    primaryTypeDisplayName?: string;
  }>;
}

export async function generateCompetitorAnalysis(
  payload: CompetitorAnalysisPayload
): Promise<{ reportMarkdown: string; places: GroundedPlace[] }> {
  const ai = getGeminiClient();

  const competitorsBlock =
    payload.nearbyCompetitors && payload.nearbyCompetitors.length > 0
      ? payload.nearbyCompetitors
          .map(
            (c, i) =>
              `${i + 1}. ${c.displayName} — Puan: ${c.rating ?? 'Bilinmiyor'} (${c.userRatingCount ?? 0} yorum), Kategori: ${c.primaryTypeDisplayName ?? 'Belirtilmedi'}, Adres: ${c.formattedAddress ?? 'Belirtilmedi'}`
          )
          .join('\n')
      : 'Henüz haritadan otomatik rakip listesi çekilmedi; Google Maps Grounding aracını kullanarak çevredeki gerçek rakipleri araştır.';

  const prompt = [
    `İşletme Adı: ${payload.businessName}`,
    payload.address ? `Adres: ${payload.address}` : '',
    payload.serviceSubject ? `Hizmet Konusu / Sektör: ${payload.serviceSubject}` : '',
    payload.serviceArea ? `Hizmet Alanı: ${payload.serviceArea}` : '',
    payload.rating !== undefined
      ? `Mevcut Google Maps Puanı: ${payload.rating} (${payload.userRatingCount ?? 0} yorum)`
      : '',
    '',
    payload.businessMarkdown?.trim()
      ? `İşletme Detaylı Profili (.md):\n${payload.businessMarkdown.trim()}`
      : '',
    '',
    'Google Maps Places Üzerinden Tespit Edilen Yakın Rakipler:',
    competitorsBlock,
    '',
    'Google Maps verilerini kullanarak kapsamlı, gerçek verilere dayalı bir Türkçe Rakip Analizi ve Google İşletme Profili Büyüme Raporu hazırla:',
    '1. ## Google Maps Konum ve Profil Özeti (mevcut durum, güçlü ve eksik profil alanları)',
    '2. ## Rakip Karşılaştırma Tablosu (Markdown tablosu: İşletme, Puan, Yorum Sayısı, Öne Çıkan Fark / Zayıf Yön)',
    '3. ## Rakiplerin Güçlü ve Zayıf Yönleri (müşteri deneyimi, yorum dinamikleri, görünürlük)',
    '4. ## Rakiplerin Önüne Geçmek İçin Somut Stratejiler (Google İşletme Profili optimizasyonu, yorum artırma, fotoğraf/gönderi takvimi, hizmet farklılaşması)',
    '5. ## Öncelikli Aksiyon Listesi (Google Tasks içine eklenebilecek 5-7 net, tek cümlelik yapılacak madde)',
  ]
    .filter(Boolean)
    .join('\n');

  const mapsTool: { type: 'google_maps'; latitude?: number; longitude?: number } = {
    type: 'google_maps',
  };
  if (
    typeof payload.latitude === 'number' &&
    typeof payload.longitude === 'number' &&
    Number.isFinite(payload.latitude) &&
    Number.isFinite(payload.longitude)
  ) {
    mapsTool.latitude = payload.latitude;
    mapsTool.longitude = payload.longitude;
  }

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: prompt,
    system_instruction: SYSTEM_INSTRUCTION,
    generation_config: { thinking_level: 'medium' },
    tools: [mapsTool],
    store: false,
  });

  const reportMarkdown = interaction.output_text?.trim();
  if (!reportMarkdown) {
    throw new Error('Rakip analizi raporu oluşturulamadı. Lütfen tekrar deneyin.');
  }

  // Google Maps Grounding place links and review snippets extraction
  const placesByUrl = new Map<string, GroundedPlace>();
  for (const step of interaction.steps ?? []) {
    const s = step as unknown as Record<string, unknown>;
    if (s.type === 'google_maps_result' && Array.isArray(s.result)) {
      for (const res of s.result as Array<Record<string, unknown>>) {
        if (Array.isArray(res.places)) {
          for (const place of res.places as Array<Record<string, unknown>>) {
            const url = typeof place.url === 'string' ? place.url : undefined;
            if (url) {
              const rawSnippets = Array.isArray(place.review_snippets)
                ? (place.review_snippets as Array<Record<string, unknown>>).map((sn) => ({
                    text: typeof sn.text === 'string' ? sn.text : undefined,
                    uri: typeof sn.uri === 'string' ? sn.uri : undefined,
                  }))
                : undefined;
              placesByUrl.set(url, {
                name: typeof place.name === 'string' ? place.name : undefined,
                url,
                reviewSnippets: rawSnippets,
              });
            }
          }
        }
      }
    } else if (s.type === 'model_output' && Array.isArray(s.content)) {
      for (const block of s.content as Array<Record<string, unknown>>) {
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            const url = typeof ann.url === 'string' ? ann.url : undefined;
            if (!url || placesByUrl.has(url)) continue;
            if (ann.type === 'place_citation') {
              const rawSnippets = Array.isArray(ann.review_snippets)
                ? (ann.review_snippets as Array<Record<string, unknown>>).map((sn) => ({
                    text: typeof sn.text === 'string' ? sn.text : undefined,
                    uri: typeof sn.uri === 'string' ? sn.uri : undefined,
                  }))
                : undefined;
              placesByUrl.set(url, {
                name: typeof ann.name === 'string' ? ann.name : undefined,
                url,
                reviewSnippets: rawSnippets,
              });
            } else if (ann.type === 'url_citation') {
              placesByUrl.set(url, {
                name: typeof ann.title === 'string' ? ann.title : undefined,
                url,
              });
            }
          }
        }
      }
    }
  }

  return {
    reportMarkdown,
    places: Array.from(placesByUrl.values()),
  };
}

export interface SeoAnalysisPayload {
  websiteUrl: string;
  businessName?: string;
  serviceSubject?: string;
  serviceArea?: string;
  businessMarkdown?: string;
  mapsRating?: number;
  mapsReviewCount?: number;
}

export async function generateSeoAeoGeoAnalysis(
  payload: SeoAnalysisPayload
): Promise<{ reportMarkdown: string; sources: GroundedSource[] }> {
  const ai = getGeminiClient();

  const prompt = [
    `Analiz Edilecek Web Sitesi: ${payload.websiteUrl}`,
    payload.businessName ? `İşletme Adı: ${payload.businessName}` : '',
    payload.serviceSubject ? `Hizmet Konusu: ${payload.serviceSubject}` : '',
    payload.serviceArea ? `Hedef Bölge / Hizmet Alanı: ${payload.serviceArea}` : '',
    payload.mapsRating !== undefined
      ? `Google Maps Puanı: ${payload.mapsRating} (${payload.mapsReviewCount ?? 0} yorum)`
      : '',
    '',
    payload.businessMarkdown?.trim()
      ? `İşletme Profili (.md):\n${payload.businessMarkdown.trim()}`
      : '',
    '',
    'Web sitesini ve Google arama sonuçlarındaki mevcut görünürlüğünü inceleyerek aşağıdaki 4 bölümde somut, teknik olarak doğru ve Türkçe bir denetim raporu hazırla:',
    '1. ## SEO (Arama Motoru Optimizasyonu) Analizi — Sayfa başlıkları, meta açıklamalar, başlık hiyerarşisi (H1-H3), yerel SEO (NAP tutarlılığı ve Google Maps bağlantısı), mobil/hız ve anahtar kelime fırsatları.',
    '2. ## AEO (Yanıt Motoru Optimizasyonu) Analizi — Google Öne Çıkan Snippet, "Kullanıcılar bunları da sordu" (PAA), sesli arama uyumu, doğrudan yanıt paragrafları ve FAQPage / HowTo şema önerileri.',
    '3. ## GEO (Üretken Yapay Zeka Motoru Optimizasyonu) Analizi — Gemini, ChatGPT ve Perplexity gibi üretken arama motorlarının işletmeyi güvenilir kaynak olarak alıntılaması için otorite sinyalleri, LocalBusiness/Organization JSON-LD yapısal veri şablonu, varlık (entity) netliği, kanıt/referans ve fiyat/hizmet şeffaflığı.',
    '4. ## Öncelikli Aksiyon Listesi — Hemen uygulanabilecek 6-8 net, tek cümlelik geliştirme görevi.',
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: prompt,
    system_instruction: SYSTEM_INSTRUCTION,
    generation_config: { thinking_level: 'medium' },
    tools: [{ type: 'google_search' }, { type: 'url_context' }],
    store: false,
  });

  const reportMarkdown = interaction.output_text?.trim();
  if (!reportMarkdown) {
    throw new Error('SEO/AEO/GEO analizi oluşturulamadı. Lütfen tekrar deneyin.');
  }

  const sourcesByUrl = new Map<string, GroundedSource>();
  for (const step of interaction.steps ?? []) {
    const s = step as unknown as Record<string, unknown>;
    if (s.type === 'model_output' && Array.isArray(s.content)) {
      for (const block of s.content as Array<Record<string, unknown>>) {
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            if (ann.type === 'url_citation' && typeof ann.url === 'string' && !sourcesByUrl.has(ann.url)) {
              sourcesByUrl.set(ann.url, {
                url: ann.url,
                title: typeof ann.title === 'string' ? ann.title : undefined,
              });
            }
          }
        }
      }
    }
  }

  return {
    reportMarkdown,
    sources: Array.from(sourcesByUrl.values()),
  };
}
