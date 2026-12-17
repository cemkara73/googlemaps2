import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CheckSquare, ExternalLink, Globe, Loader2, SearchCheck } from 'lucide-react';
import type { BusinessProfile, SelectedPlaceData, SeoAnalysisResult } from '../types';
import { normalizeWebsiteUrl } from '../utils/analysisParser';

interface SeoAuditPanelProps {
  profile: BusinessProfile;
  businessMarkdown: string;
  selectedPlace: SelectedPlaceData | null;
  seoResult: SeoAnalysisResult | null;
  onSeoComplete: (result: SeoAnalysisResult) => void;
  onQueueGoogleTask: (title: string, notes: string) => void;
}

export const SeoAuditPanel: React.FC<SeoAuditPanelProps> = ({
  profile,
  businessMarkdown,
  selectedPlace,
  seoResult,
  onSeoComplete,
  onQueueGoogleTask,
}) => {
  const defaultSite = profile.websiteUrl || selectedPlace?.websiteURI || '';
  const [websiteUrl, setWebsiteUrl] = useState(defaultSite);
  const [isAuditing, setIsAuditing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!websiteUrl && defaultSite) {
      setWebsiteUrl(defaultSite);
    }
  }, [defaultSite, websiteUrl]);

  const handleAuditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeWebsiteUrl(websiteUrl);
    if (!normalized) {
      setErrorMsg('Lütfen geçerli bir web sitesi adresi girin (ör. https://isletmeniz.com).');
      return;
    }

    setIsAuditing(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/analyze/seo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          websiteUrl: normalized,
          businessName: selectedPlace?.displayName || profile.businessName || undefined,
          serviceSubject: profile.serviceSubject || selectedPlace?.primaryTypeDisplayName || undefined,
          serviceArea: profile.serviceArea || undefined,
          businessMarkdown: businessMarkdown.trim() || undefined,
          mapsRating: selectedPlace?.rating,
          mapsReviewCount: selectedPlace?.userRatingCount,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Web sitesi analizi tamamlanamadı.');
      }

      onSeoComplete(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'SEO/AEO/GEO analizi sırasında hata oluştu.');
    } finally {
      setIsAuditing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1.5 border-b border-slate-200 pb-6 max-w-3xl">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Web Sitesi SEO, AEO ve GEO Analizi
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          İşletmenizin web sitesini Google Arama (SEO), Yanıt Motorları / Öne Çıkan Snippet (AEO) ve Üretken Yapay Zeka Motorları (GEO) açısından canlı web verileriyle denetleyin.
        </p>
      </div>

      {/* Analiz Formu */}
      <form
        onSubmit={handleAuditSubmit}
        noValidate
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-end gap-4">
          <div className="flex-1">
            <label htmlFor="seo-website-url" className="block text-xs font-semibold text-slate-700 mb-1.5">
              İşletme Web Sitesi Adresi <span className="text-red-600">*</span>
            </label>
            <div className="relative flex items-center">
              <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" aria-hidden="true" />
              <input
                id="seo-website-url"
                type="url"
                value={websiteUrl}
                onChange={(e) => {
                  setWebsiteUrl(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="https://isletmeniz.com"
                className="w-full pl-10 pr-4 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isAuditing}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAuditing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Site Denetleniyor...
              </>
            ) : (
              <>
                <SearchCheck className="w-4 h-4" aria-hidden="true" />
                SEO / AEO / GEO Analizini Başlat
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 text-xs text-slate-600">
          <div>
            <strong className="text-slate-900 block mb-0.5">SEO (Arama Motoru)</strong>
            Başlık/meta yapısı, yerel anahtar kelimeler, Google Maps NAP tutarlılığı ve teknik performans.
          </div>
          <div>
            <strong className="text-slate-900 block mb-0.5">AEO (Yanıt Motoru)</strong>
            Öne çıkan yanıt kutuları, sesli arama uyumu, doğrudan yanıt paragrafları ve FAQPage şeması.
          </div>
          <div>
            <strong className="text-slate-900 block mb-0.5">GEO (Üretken Yapay Zeka)</strong>
            Gemini, ChatGPT ve Perplexity gibi YZ motorlarının işletmenizi kaynak olarak önermesi için otorite ve JSON-LD sinyalleri.
          </div>
        </div>

        {errorMsg && (
          <div role="alert" className="px-4 py-2.5 text-xs bg-red-50 border border-red-200 text-red-800 rounded-lg">
            {errorMsg}
          </div>
        )}
      </form>

      {isAuditing && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3" aria-busy="true">
          <p className="text-sm font-semibold text-slate-800">
            Web sitesi içeriği ve canlı Google Arama sinyalleri inceleniyor...
          </p>
          <div className="h-4 bg-slate-100 rounded w-1/2 animate-pulse" />
          <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
          <div className="h-4 bg-slate-100 rounded w-4/5 animate-pulse" />
        </section>
      )}

      {seoResult && !isAuditing && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <article className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Denetim Raporu
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{seoResult.websiteUrl}</p>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {new Date(seoResult.generatedAt).toLocaleString('tr-TR')}
              </span>
            </div>

            <div className="report-prose">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {seoResult.reportMarkdown}
              </ReactMarkdown>
            </div>

            {seoResult.sources.length > 0 && (
              <div className="pt-5 border-t border-slate-200 space-y-2.5">
                <h3 className="text-xs font-bold text-slate-900">
                  Google Arama Kaynakları
                </h3>
                <ul className="space-y-1.5">
                  {seoResult.sources.map((src) => (
                    <li key={src.url} className="text-xs">
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-medium text-teal-700 hover:text-teal-900 underline underline-offset-2 break-all"
                      >
                        {src.title || src.url}
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>

          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Uygulama Görevleri ({seoResult.actionItems.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                SEO, AEO ve GEO iyileştirmelerini takip etmek için Google Tasks listenize ekleyin.
              </p>
            </div>

            {seoResult.actionItems.length === 0 ? (
              <p className="text-xs text-slate-500">
                Rapor içerisindeki maddeleri görev listenize ekleyebilirsiniz.
              </p>
            ) : (
              <ul className="space-y-3">
                {seoResult.actionItems.map((item, idx) => (
                  <li
                    key={`${idx}-${item.slice(0, 24)}`}
                    className="pb-3 border-b border-slate-100 last:border-b-0 last:pb-0 space-y-2"
                  >
                    <p className="text-xs text-slate-800 leading-relaxed">{item}</p>
                    <button
                      type="button"
                      onClick={() =>
                        onQueueGoogleTask(
                          item,
                          `SEO/AEO/GEO Denetimi: ${seoResult.websiteUrl}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                    >
                      <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      Google Tasks&apos;a Ekle
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};
