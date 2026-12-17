import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import {
  generateCompetitorAnalysis,
  generateReviewReply,
  generateSeoAeoGeoAnalysis,
} from './lib/gemini.ts';
import { extractActionItemsFromMarkdown, normalizeWebsiteUrl } from './src/utils/analysisParser.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const reviewReplySchema = z.object({
  reviewText: z.string().trim().min(3, 'Yorum metni en az 3 karakter olmalıdır.').max(4000),
  rating: z.number().min(1).max(5),
  reviewerName: z.string().trim().max(120).optional(),
  tone: z.enum(['samimi', 'kurumsal', 'cozum', 'kisa']).default('samimi'),
  customNote: z.string().trim().max(1000).optional(),
  businessMarkdown: z.string().max(25000).optional(),
  placeName: z.string().trim().max(200).optional(),
});

const competitorSchema = z.object({
  businessName: z.string().trim().min(2, 'İşletme adı gereklidir.').max(200),
  address: z.string().trim().max(400).optional(),
  serviceSubject: z.string().trim().max(300).optional(),
  serviceArea: z.string().trim().max(300).optional(),
  rating: z.number().min(0).max(5).optional(),
  userRatingCount: z.number().min(0).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  businessMarkdown: z.string().max(25000).optional(),
  nearbyCompetitors: z
    .array(
      z.object({
        displayName: z.string().max(200),
        formattedAddress: z.string().max(400).optional(),
        rating: z.number().optional(),
        userRatingCount: z.number().optional(),
        primaryTypeDisplayName: z.string().max(150).optional(),
      })
    )
    .max(15)
    .optional(),
});

const seoSchema = z.object({
  websiteUrl: z.string().trim().min(4, 'Geçerli bir web sitesi adresi girin.').max(500),
  businessName: z.string().trim().max(200).optional(),
  serviceSubject: z.string().trim().max(300).optional(),
  serviceArea: z.string().trim().max(300).optional(),
  businessMarkdown: z.string().max(25000).optional(),
  mapsRating: z.number().min(0).max(5).optional(),
  mapsReviewCount: z.number().min(0).optional(),
});

function formatGeminiError(err: unknown): { status: number; message: string } {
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
  return {
    status: 500,
    message: raw || 'Yapay zeka servisi ile iletişim kurulurken beklenmeyen bir hata oluştu.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/reviews/reply', async (req, res) => {
    const parsed = reviewReplySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Geçersiz yorum verisi.',
      });
      return;
    }

    try {
      const result = await generateReviewReply(parsed.data);
      res.json(result);
    } catch (err) {
      console.error('Review reply error:', err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/analyze/competitors', async (req, res) => {
    const parsed = competitorSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Geçersiz rakip analizi isteği.',
      });
      return;
    }

    try {
      const result = await generateCompetitorAnalysis(parsed.data);
      const actionItems = extractActionItemsFromMarkdown(result.reportMarkdown, 8);
      res.json({
        ...result,
        actionItems,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Competitor analysis error:', err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/analyze/seo', async (req, res) => {
    const parsed = seoSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Geçersiz SEO/AEO/GEO isteği.',
      });
      return;
    }

    const normalizedUrl = normalizeWebsiteUrl(parsed.data.websiteUrl);
    if (!normalizedUrl) {
      res.status(400).json({
        error: 'Lütfen geçerli bir web sitesi adresi girin (ör. https://isletmeniz.com).',
      });
      return;
    }

    try {
      const result = await generateSeoAeoGeoAnalysis({
        ...parsed.data,
        websiteUrl: normalizedUrl,
      });
      const actionItems = extractActionItemsFromMarkdown(result.reportMarkdown, 8);
      res.json({
        ...result,
        actionItems,
        websiteUrl: normalizedUrl,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('SEO/AEO/GEO analysis error:', err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HaritaYanıt sunucusu http://0.0.0.0:${PORT} üzerinde çalışıyor.`);
  });
}

startServer().catch((err) => {
  console.error('Sunucu başlatılamadı:', err);
  process.exit(1);
});
