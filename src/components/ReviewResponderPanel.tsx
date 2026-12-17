import React, { useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  ExternalLink,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import { PlaceSearchBar } from './PlaceSearchBar';
import type {
  BusinessProfile,
  PlaceReviewItem,
  ReplyTone,
  SavedReplyRecord,
  SelectedPlaceData,
} from '../types';
import { formatStarLabel } from '../utils/analysisParser';
import { calculateProfileCompleteness } from '../utils/businessMarkdown';

interface ReviewResponderPanelProps {
  profile: BusinessProfile;
  businessMarkdown: string;
  selectedPlace: SelectedPlaceData | null;
  onPlaceSelected: (place: SelectedPlaceData) => void;
  onClearPlace: () => void;
  replyHistory: SavedReplyRecord[];
  onSaveReplyRecord: (record: SavedReplyRecord) => void;
  onDeleteReplyRecord: (id: string) => void;
  onNavigateProfile: () => void;
  onQueueGoogleTask: (title: string, notes: string) => void;
}

const TONE_OPTIONS: Array<{ id: ReplyTone; label: string; hint: string }> = [
  { id: 'samimi', label: 'Samimi ve Sıcak', hint: 'Doğal, misafirperver ve içten' },
  { id: 'kurumsal', label: 'Kurumsal ve Nazik', hint: 'Güven verici ve profesyonel' },
  { id: 'cozum', label: 'Çözüm Odaklı', hint: 'Şikayet ve telafi durumları için' },
  { id: 'kisa', label: 'Kısa ve İçten', hint: '2-3 cümlelik öz yanıt' },
];

export const ReviewResponderPanel: React.FC<ReviewResponderPanelProps> = ({
  profile,
  businessMarkdown,
  selectedPlace,
  onPlaceSelected,
  onClearPlace,
  replyHistory,
  onSaveReplyRecord,
  onDeleteReplyRecord,
  onNavigateProfile,
  onQueueGoogleTask,
}) => {
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);
  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [reviewText, setReviewText] = useState('');
  const [tone, setTone] = useState<ReplyTone>('samimi');
  const [customNote, setCustomNote] = useState('');

  const [generatedReply, setGeneratedReply] = useState('');
  const [sentiment, setSentiment] = useState<string>('');
  const [keyTopics, setKeyTopics] = useState<string[]>([]);
  const [suggestedTask, setSuggestedTask] = useState<string | undefined>(undefined);
  const [isGenerating, setIsGenerating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const profileStats = calculateProfileCompleteness(profile, businessMarkdown);

  const handleSelectGoogleReview = (review: PlaceReviewItem) => {
    setSelectedReviewId(review.id);
    setReviewerName(review.authorName);
    setRating(Math.max(1, Math.min(5, Math.round(review.rating))));
    setReviewText(review.text || 'Sadece yıldız puanı bırakılmış (yorum metni yok).');
    if (review.rating <= 2) {
      setTone('cozum');
    } else {
      setTone('samimi');
    }
    setFormError(null);
  };

  const handleGenerateReply = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (reviewText.trim().length < 3) {
      setFormError('Lütfen yanıtlamak istediğiniz müşteri yorumunu girin veya listeden bir yorum seçin.');
      return;
    }

    setIsGenerating(true);
    setFormError(null);

    try {
      const res = await fetch('/api/reviews/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewText: reviewText.trim(),
          rating,
          reviewerName: reviewerName.trim() || undefined,
          tone,
          customNote: customNote.trim() || undefined,
          businessMarkdown: businessMarkdown.trim() || undefined,
          placeName: selectedPlace?.displayName || profile.businessName || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Yanıt oluşturulurken bir hata oluştu.');
      }

      setGeneratedReply(data.reply || '');
      setSentiment(data.sentiment || '');
      setKeyTopics(Array.isArray(data.keyTopics) ? data.keyTopics : []);
      setSuggestedTask(data.suggestedTask || undefined);

      onSaveReplyRecord({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
        reviewerName: reviewerName.trim() || 'Misafir',
        rating,
        reviewText: reviewText.trim(),
        replyText: data.reply || '',
        tone,
        sentiment: data.sentiment || '',
        suggestedTask: data.suggestedTask || undefined,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Yanıt oluşturulamadı.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyText = async (text: string, key: string) => {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((curr) => (curr === key ? null : curr)), 2200);
    } catch {
      setFormError('Panoya kopyalama başarısız oldu. Yanıtı metin kutusundan seçip kopyalayabilirsiniz.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Üst Başlık */}
      <div className="space-y-1.5 border-b border-slate-200 pb-6 max-w-3xl">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Google Maps Yorum Yanıtlayıcı
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          İşletmenizin Google Maps yorumlarını çekin veya yeni bir yorumu yapıştırın; işletme profilinize uygun samimi yanıtı oluşturup tek tıkla kopyalayarak Google Maps&apos;e ekleyin.
        </p>
        {profileStats.hasContext && (
          <p className="text-xs text-slate-500 pt-1 tabular-nums">
            Aktif profil: <strong className="text-slate-700">{profile.businessName || 'İşletme .md'}</strong>
            {' · '}
            Doluluk %{profileStats.percent}
          </p>
        )}
      </div>

      {/* İşletme MD Profili Uyarı Bandı (Eksikse) */}
      {!profileStats.hasContext && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 bg-amber-50/80 border border-amber-200 rounded-xl">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-amber-950">
              İşletme .md bilgi dosyanız henüz tanımlanmadı
            </p>
            <p className="text-xs text-amber-900/80 leading-relaxed">
              Daha isabetli, markanıza özel ve iletişim bilgilerinizi içeren yanıtlar için mevcut bir <code className="font-mono">.md</code> dosyası yükleyin veya hızlı bilgi formunu doldurun.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateProfile}
            className="px-4 py-2 text-xs font-semibold text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            MD Yükle veya Form Doldur
          </button>
        </div>
      )}

      {/* Google Maps İşletme Seçici */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              1. Google Maps İşletmenizi Bağlayın (İsteğe Bağlı)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              İşletmenizi seçtiğinizde Google Maps üzerindeki son müşteri yorumları doğrudan listelenir.
            </p>
          </div>
        </div>

        <PlaceSearchBar
          selectedPlace={selectedPlace}
          onPlaceSelected={onPlaceSelected}
          onClearPlace={() => {
            onClearPlace();
            setSelectedReviewId(null);
          }}
        />

        {selectedPlace && selectedPlace.reviews.length > 0 && (
          <div className="pt-2 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-700">
                Google Maps&apos;ten Alınan Son Yorumlar ({selectedPlace.reviews.length})
              </h3>
              <span className="text-xs text-slate-500">
                Yanıtlamak için bir yoruma tıklayın
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {selectedPlace.reviews.map((rev) => {
                const isActive = selectedReviewId === rev.id;
                return (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => handleSelectGoogleReview(rev)}
                    className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                      isActive
                        ? 'border-teal-600 bg-teal-50/40'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {rev.authorName}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 tabular-nums shrink-0">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                        {rev.rating.toFixed(1)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                      {rev.text || 'Yorum metni bırakılmadan puan verilmiş.'}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{rev.relativeTime || 'Google Maps Yorumu'}</span>
                      {rev.authorUri && (
                        <a
                          href={rev.authorUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-teal-700 hover:underline"
                        >
                          Yazar Profili
                        </a>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {selectedPlace && selectedPlace.reviews.length === 0 && (
          <p className="text-xs text-slate-500 pt-1">
            Bu işletme için Google Places API üzerinden kamuya açık yorum dönmedi; aşağıdaki alana Google İşletme Profilinizdeki herhangi bir yorumu yapıştırarak yanıt üretebilirsiniz.
          </p>
        )}
      </section>

      {/* Ana 2 Sütunlu Yanıt Stüdyosu */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sol: Yorum Girişi & Ton */}
        <form
          onSubmit={handleGenerateReply}
          className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              2. Müşteri Yorumu ve Yanıt Tercihi
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rev-author" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Yorumu Yazan (İsteğe Bağlı)
              </label>
              <input
                id="rev-author"
                type="text"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="Örn. Ayşe Hanım veya Mehmet Bey"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Müşteri Puanı
              </span>
              <div className="flex items-center gap-1.5 pt-1" role="radiogroup" aria-label="Müşteri yıldız puanı">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={rating === star}
                    aria-label={`${star} yıldız`}
                    onClick={() => setRating(star)}
                    className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                      star <= rating
                        ? 'bg-amber-50 border-amber-300 text-amber-500'
                        : 'bg-white border-slate-200 text-slate-300 hover:text-amber-400'
                    }`}
                  >
                    <Star
                      className={`w-4 h-4 ${star <= rating ? 'fill-amber-400' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                {formatStarLabel(rating)}
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="rev-text" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Müşteri Yorumu <span className="text-red-600">*</span>
            </label>
            <textarea
              id="rev-text"
              rows={5}
              value={reviewText}
              onChange={(e) => {
                setReviewText(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Google Maps'teki müşteri yorumunu buraya yapıştırın veya yukarıdan seçin..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Yanıt Üslubu
            </span>
            <div className="grid grid-cols-2 gap-2">
              {TONE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTone(opt.id)}
                  className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                    tone === opt.id
                      ? 'bg-teal-50/70 border-teal-600 text-teal-950'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{opt.hint}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="rev-note" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Eklemek İstediğiniz Özel Not (İsteğe Bağlı)
            </label>
            <input
              id="rev-note"
              type="text"
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="Örn. O gün yoğunluk yaşandığını belirt, kahve ikramı teklif etmeden çözüm sun..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
            />
          </div>

          {formError && (
            <div role="alert" className="px-3.5 py-2.5 text-xs bg-red-50 border border-red-200 text-red-800 rounded-lg">
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={isGenerating}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Samimi Yanıt Hazırlanıyor...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" aria-hidden="true" />
                Samimi Yanıt Oluştur
              </>
            )}
          </button>
        </form>

        {/* Sağ: Hazırlanan Yanıt & Kopyala */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              3. Google Maps İçin Hazır Yanıt
            </h2>
            {sentiment && (
              <span className="text-xs text-slate-500">
                Duygu: <strong className="text-slate-800">{sentiment}</strong>
              </span>
            )}
          </div>

          {!generatedReply && !isGenerating ? (
            <div className="py-12 px-4 text-center space-y-2.5 border border-dashed border-slate-200 rounded-lg bg-slate-50/50">
              <MessageSquareText className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-800">
                Henüz yanıt oluşturulmadı
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                Soldaki alandan bir müşteri yorumu seçip veya yapıştırıp &quot;Samimi Yanıt Oluştur&quot; butonuna bastığınızda kopyalanmaya hazır yanıtınız burada görünecek.
              </p>
            </div>
          ) : isGenerating ? (
            <div className="space-y-3 py-6" aria-busy="true" aria-label="Yanıt yükleniyor">
              <div className="h-4 bg-slate-100 rounded w-3/4 animate-pulse" />
              <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
              <div className="h-4 bg-slate-100 rounded w-5/6 animate-pulse" />
              <div className="h-4 bg-slate-100 rounded w-2/3 animate-pulse" />
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label htmlFor="generated-reply-box" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Yanıt Metni (Kopyalamadan önce düzenleyebilirsiniz)
                </label>
                <textarea
                  id="generated-reply-box"
                  rows={7}
                  value={generatedReply}
                  onChange={(e) => setGeneratedReply(e.target.value)}
                  className="w-full px-4 py-3 text-sm leading-relaxed text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                />
              </div>

              {keyTopics.length > 0 && (
                <p className="text-xs text-slate-500">
                  Yorumda öne çıkan konular:{' '}
                  <span className="text-slate-700 font-medium">{keyTopics.join(' · ')}</span>
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopyText(generatedReply, 'current')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copiedId === 'current' ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      Panoya Kopyalandı
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      Yanıtı Kopyala
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleGenerateReply()}
                  disabled={isGenerating}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Alternatif Üret
                </button>

                {selectedPlace?.googleMapsURI && (
                  <a
                    href={selectedPlace.googleMapsURI}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 whitespace-nowrap"
                  >
                    Google Maps&apos;e Yapıştır
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>

              {suggestedTask && (
                <div className="mt-4 pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-slate-900">
                      Önerilen İç Takip Görevi
                    </p>
                    <p className="text-xs text-slate-600">{suggestedTask}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onQueueGoogleTask(
                        suggestedTask,
                        `Müşteri Yorumu (${rating}/5): ${reviewText.slice(0, 240)}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    Google Tasks&apos;a Ekle
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Kaydedilen Yanıt Geçmişi */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-slate-900">
            Hazırlanan Son Yanıtlar ({replyHistory.length})
          </h2>
          <span className="text-xs text-slate-500">Tarayıcınızda saklanır</span>
        </div>

        {replyHistory.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            Oluşturduğunuz müşteri yorumu yanıtları burada kronolojik olarak arşivlenir; istediğiniz zaman yeniden kopyalayabilirsiniz.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {replyHistory.slice(0, 8).map((item) => (
              <div key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <strong className="text-slate-900">{item.reviewerName}</strong>
                    <span aria-hidden="true">·</span>
                    <span>{item.rating} / 5 Yıldız</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(item.createdAt).toLocaleDateString('tr-TR')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyText(item.replyText, item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                          Kopyalandı
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          Kopyala
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReplyRecord(item.id)}
                      aria-label={`"${item.reviewerName}" yanıt kaydını sil`}
                      className="p-1.5 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-500 italic">&ldquo;{item.reviewText}&rdquo;</p>
                <p className="text-sm text-slate-800 leading-relaxed">{item.replyText}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
