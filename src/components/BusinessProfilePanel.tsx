import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  FileUp,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import type { BusinessProfile } from '../types';
import {
  calculateProfileCompleteness,
  createEmptyBusinessProfile,
  generateBusinessMarkdown,
  generateTemplateMarkdown,
  parseBusinessMarkdown,
  validateBusinessProfile,
} from '../utils/businessMarkdown';

interface BusinessProfilePanelProps {
  profile: BusinessProfile;
  rawMarkdown: string;
  onSaveProfile: (profile: BusinessProfile, markdown: string) => void;
  onProceedToReviews: () => void;
}

type ProfileMode = 'form' | 'markdown';

export const BusinessProfilePanel: React.FC<BusinessProfilePanelProps> = ({
  profile,
  rawMarkdown,
  onSaveProfile,
  onProceedToReviews,
}) => {
  const [mode, setMode] = useState<ProfileMode>(rawMarkdown && !profile.businessName ? 'markdown' : 'form');
  const [draft, setDraft] = useState<BusinessProfile>(profile);
  const [markdownText, setMarkdownText] = useState<string>(rawMarkdown);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stats = calculateProfileCompleteness(draft, markdownText);

  const handleFieldChange = (field: keyof BusinessProfile, value: string) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    setSaveMessage(null);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateBusinessProfile(draft);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSaveMessage(null);
      return;
    }

    const generatedMd = generateBusinessMarkdown(draft);
    setMarkdownText(generatedMd);
    setErrors({});
    onSaveProfile(draft, generatedMd);
    setSaveMessage('İşletme profiliniz kaydedildi ve .md belgesi güncellendi.');
  };

  const handleSaveRawMarkdown = () => {
    const trimmed = markdownText.trim();
    if (trimmed.length < 20) {
      setUploadError('Lütfen en az birkaç satır işletme bilgisi içeren geçerli bir .md içeriği girin.');
      return;
    }
    setUploadError(null);
    const parsed = parseBusinessMarkdown(trimmed);
    const merged: BusinessProfile = { ...draft, ...parsed };
    setDraft(merged);
    onSaveProfile(merged, trimmed);
    setSaveMessage('MD dosyası işlendi, form alanlarıyla eşleştirildi ve kaydedildi.');
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.md') && !lowerName.endsWith('.markdown') && !lowerName.endsWith('.txt')) {
      setUploadError('Lütfen yalnızca .md, .markdown veya .txt uzantılı bir dosya yükleyin.');
      return;
    }
    try {
      const content = await file.text();
      if (!content.trim()) {
        setUploadError('Yüklenen dosya boş görünüyor.');
        return;
      }
      const parsed = parseBusinessMarkdown(content);
      const merged: BusinessProfile = { ...createEmptyBusinessProfile(), ...draft, ...parsed };
      setDraft(merged);
      setMarkdownText(content);
      onSaveProfile(merged, content);
      setSaveMessage(`"${file.name}" yüklendi ve işletme bağlamı olarak etkinleştirildi.`);
      setMode('markdown');
    } catch {
      setUploadError('Dosya okunurken bir hata oluştu.');
    }
  };

  const handleDownloadMarkdown = () => {
    const content = markdownText.trim() || generateBusinessMarkdown(draft);
    const slug = (draft.businessName.trim() || 'isletme-profili')
      .toLowerCase()
      .replace(/[^a-z0-9çğıöşü]+/gi, '-')
      .replace(/^-|-$/g, '');
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug || 'isletme-profili'}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTemplate = () => {
    const content = generateTemplateMarkdown();
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ornek-isletme-profili.md';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyMarkdown = async () => {
    const content = markdownText.trim() || generateBusinessMarkdown(draft);
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMd(true);
      window.setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      setUploadError('Panoya kopyalama tarayıcı tarafından engellendi.');
    }
  };

  const handleLoadSample = () => {
    const sampleMd = generateTemplateMarkdown();
    const parsed = parseBusinessMarkdown(sampleMd);
    const merged = { ...createEmptyBusinessProfile(), ...parsed };
    setDraft(merged);
    setMarkdownText(sampleMd);
    setErrors({});
    setSaveMessage('Örnek işletme şablonu forma yüklendi. Kendi bilgilerinizle düzenleyip kaydedebilirsiniz.');
  };

  const handleReset = () => {
    const empty = createEmptyBusinessProfile();
    setDraft(empty);
    setMarkdownText('');
    setErrors({});
    onSaveProfile(empty, '');
    setSaveMessage('İşletme profili temizlendi.');
  };

  return (
    <div className="space-y-8">
      {/* Header & Mode Switch */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 pb-6">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            İşletme Profili ve MD Bilgi Dosyası
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Yapay zekanın müşteri yorumlarına işletmenizin gerçek dili, hizmetleri ve iletişim
            bilgileriyle yanıt verebilmesi için hazır <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">.md</code> dosyanızı yükleyin veya aşağıdaki bilgi formunu doldurun.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-500 tabular-nums">
            <span>Doluluk: %{stats.percent} ({stats.filledCount}/{stats.totalCount} alan)</span>
            <span aria-hidden="true">·</span>
            <span>{stats.hasContext ? 'YZ yanıt bağlamı hazır' : 'Henüz işletme bağlamı kaydedilmedi'}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div
            role="tablist"
            aria-label="Profil düzenleme modu"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'form'}
              onClick={() => setMode('form')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'form'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bilgi Formu
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'markdown'}
              onClick={() => {
                if (!markdownText.trim() && draft.businessName.trim()) {
                  setMarkdownText(generateBusinessMarkdown(draft));
                }
                setMode('markdown');
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'markdown'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              MD Dosyası Yükle / Düzenle
            </button>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
            .md Yükle
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            className="hidden"
            aria-label="İşletme bilgi MD dosyası seç"
            onChange={(e) => {
              void handleFileUpload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {saveMessage && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg"
        >
          <span className="font-medium">{saveMessage}</span>
          <button
            type="button"
            onClick={onProceedToReviews}
            className="text-xs font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950 whitespace-nowrap cursor-pointer"
          >
            Yorum Yanıtlayıcıya Geç
          </button>
        </div>
      )}

      {uploadError && (
        <div
          role="alert"
          className="px-4 py-3 text-sm bg-red-50 border border-red-200 text-red-800 rounded-lg"
        >
          {uploadError}
        </div>
      )}

      {mode === 'markdown' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  İşletme MD Dosyası İçeriği
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Hazır bir Markdown dosyanız varsa yükleyin veya doğrudan buraya yapıştırın.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Şablon İndir
                </button>
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  {copiedMd ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      Kopyalandı
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Kopyala
                    </>
                  )}
                </button>
              </div>
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleFileUpload(e.dataTransfer.files?.[0]);
              }}
              className="border border-dashed border-slate-300 rounded-lg p-4 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 text-xs text-slate-600">
                <FileText className="w-5 h-5 text-teal-700 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="text-slate-900">.md dosyanızı</strong> buraya sürükleyip bırakabilir veya bilgisayarınızdan seçebilirsiniz.
                </span>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Dosya Seç
              </button>
            </div>

            <div>
              <label htmlFor="raw-markdown-editor" className="block text-xs font-semibold text-slate-700 mb-2">
                Markdown Kaynağı (.md)
              </label>
              <textarea
                id="raw-markdown-editor"
                rows={18}
                value={markdownText}
                onChange={(e) => setMarkdownText(e.target.value)}
                placeholder="# İşletme Adı&#10;&#10;## Temel İşletme Bilgileri&#10;- **Yerleşke / Açık Adres:** ...&#10;- **Hizmet Konusu:** ..."
                className="w-full font-mono text-xs leading-relaxed text-slate-900 bg-slate-50 border border-slate-300 rounded-lg p-4 focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                .md Olarak İndir
              </button>
              <button
                type="button"
                onClick={handleSaveRawMarkdown}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                MD Dosyasını Kaydet ve Uygula
              </button>
            </div>
          </div>

          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              MD Dosyası Neden Önemli?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Müşteri yorumlarına verilen yanıtların samimi ve tutarlı olması için yapay zeka bu belgedeki
              gerçek bilgileri kullanır:
            </p>
            <ul className="space-y-2.5 text-xs text-slate-700 list-disc pl-4">
              <li>Olumsuz yorumlarda doğru telefon veya WhatsApp destek hattınızı paylaşır.</li>
              <li>Hizmet kapsamınız ve çalışma saatleriniz hakkında hatalı bilgi vermez.</li>
              <li>Rakip ve SEO/AEO/GEO analizlerinde hedef bölgenizi ve değer önerinizi baz alır.</li>
              <li>Dosyanızı bilgisayarınıza kaydedip dilediğiniz zaman yeniden yükleyebilirsiniz.</li>
            </ul>
            <div className="pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setMode('form')}
                className="w-full px-4 py-2 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors cursor-pointer"
              >
                MD Dosyam Yok, Formla Oluştur
              </button>
            </div>
          </aside>
        </div>
      ) : (
        <form onSubmit={handleFormSubmit} noValidate className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-5 py-4">
            <p className="text-xs text-slate-600">
              Formu doldurup kaydettiğinizde standart bir <strong className="text-slate-900">isletme-profili.md</strong> dosyası otomatik oluşturulur.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Örnek Şablon Doldur
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Temizle
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 space-y-6">
              {/* Bölüm 1: Temel Bilgiler */}
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-slate-900">
                    01. Temel İşletme ve Yerleşke Bilgileri
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="bp-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      İşletme Adı <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="bp-name"
                      type="text"
                      value={draft.businessName}
                      onChange={(e) => handleFieldChange('businessName', e.target.value)}
                      placeholder="Örn. Moda Artizan Kahve & Fırın"
                      className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 ${
                        errors.businessName ? 'border-red-400' : 'border-slate-300 focus:border-teal-600'
                      }`}
                    />
                    {errors.businessName && (
                      <p className="mt-1 text-xs text-red-600">{errors.businessName}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="bp-founded" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Kuruluş Tarihi
                    </label>
                    <input
                      id="bp-founded"
                      type="text"
                      value={draft.foundedDate}
                      onChange={(e) => handleFieldChange('foundedDate', e.target.value)}
                      placeholder="Örn. 2019 veya Mart 2016"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="bp-subject" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      İşletme Hizmet Konusu <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="bp-subject"
                      type="text"
                      value={draft.serviceSubject}
                      onChange={(e) => handleFieldChange('serviceSubject', e.target.value)}
                      placeholder="Örn. Diş Kliniği, Butik Otel, Restoran, Teknik Servis"
                      className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 ${
                        errors.serviceSubject ? 'border-red-400' : 'border-slate-300 focus:border-teal-600'
                      }`}
                    />
                    {errors.serviceSubject && (
                      <p className="mt-1 text-xs text-red-600">{errors.serviceSubject}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="bp-area" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Hizmet Alanı / Bölgesi
                    </label>
                    <input
                      id="bp-area"
                      type="text"
                      value={draft.serviceArea}
                      onChange={(e) => handleFieldChange('serviceArea', e.target.value)}
                      placeholder="Örn. Kadıköy, Ataşehir ve tüm İstanbul geneli"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="bp-address" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    İşletme Adresi (Yerleşke Adresi) <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="bp-address"
                    type="text"
                    value={draft.address}
                    onChange={(e) => handleFieldChange('address', e.target.value)}
                    placeholder="Mahalle, Cadde/Sokak, Kapı No, İlçe / İl"
                    className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 ${
                      errors.address ? 'border-red-400' : 'border-slate-300 focus:border-teal-600'
                    }`}
                  />
                  {errors.address && (
                    <p className="mt-1 text-xs text-red-600">{errors.address}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="bp-hours" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Çalışma Saatleri ve Randevu / Teslimat Politikası (Ek Bilgi)
                  </label>
                  <input
                    id="bp-hours"
                    type="text"
                    value={draft.workingHours}
                    onChange={(e) => handleFieldChange('workingHours', e.target.value)}
                    placeholder="Örn. Hafta içi 09:00-19:00, Cumartesi 10:00-17:00, randevu ile hizmet"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                  />
                </div>
              </section>

              {/* Bölüm 2: İletişim & Sosyal Medya */}
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-slate-900">
                    02. İletişim ve Sosyal Medya Adresleri
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="bp-web" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Web Sitesi Adresi
                    </label>
                    <input
                      id="bp-web"
                      type="url"
                      value={draft.websiteUrl}
                      onChange={(e) => handleFieldChange('websiteUrl', e.target.value)}
                      placeholder="https://isletmeniz.com"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="bp-phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Telefon
                    </label>
                    <input
                      id="bp-phone"
                      type="tel"
                      value={draft.phone}
                      onChange={(e) => handleFieldChange('phone', e.target.value)}
                      placeholder="+90 212 000 00 00"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="bp-whatsapp" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      WhatsApp Hattı
                    </label>
                    <input
                      id="bp-whatsapp"
                      type="tel"
                      value={draft.whatsapp}
                      onChange={(e) => handleFieldChange('whatsapp', e.target.value)}
                      placeholder="+90 5XX XXX XX XX"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="bp-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      E-posta
                    </label>
                    <input
                      id="bp-email"
                      type="email"
                      value={draft.email}
                      onChange={(e) => handleFieldChange('email', e.target.value)}
                      placeholder="merhaba@isletmeniz.com"
                      className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 ${
                        errors.email ? 'border-red-400' : 'border-slate-300 focus:border-teal-600'
                      }`}
                    />
                    {errors.email && (
                      <p className="mt-1 text-xs text-red-600">{errors.email}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="bp-meta" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Meta (Instagram / Facebook)
                    </label>
                    <input
                      id="bp-meta"
                      type="text"
                      value={draft.metaUrl}
                      onChange={(e) => handleFieldChange('metaUrl', e.target.value)}
                      placeholder="https://instagram.com/hesabiniz"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="bp-x" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      X (Twitter)
                    </label>
                    <input
                      id="bp-x"
                      type="text"
                      value={draft.xUrl}
                      onChange={(e) => handleFieldChange('xUrl', e.target.value)}
                      placeholder="https://x.com/hesabiniz"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="bp-pinterest" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Pinterest
                    </label>
                    <input
                      id="bp-pinterest"
                      type="text"
                      value={draft.pinterestUrl}
                      onChange={(e) => handleFieldChange('pinterestUrl', e.target.value)}
                      placeholder="https://pinterest.com/hesabiniz"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="bp-tiktok" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      TikTok
                    </label>
                    <input
                      id="bp-tiktok"
                      type="text"
                      value={draft.tiktokUrl}
                      onChange={(e) => handleFieldChange('tiktokUrl', e.target.value)}
                      placeholder="https://tiktok.com/@hesabiniz"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="bp-linkedin" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      LinkedIn / YouTube (Ek Sosyal Kanal)
                    </label>
                    <input
                      id="bp-linkedin"
                      type="text"
                      value={draft.linkedinUrl}
                      onChange={(e) => handleFieldChange('linkedinUrl', e.target.value)}
                      placeholder="https://linkedin.com/company/isletmeniz"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>
                </div>
              </section>

              {/* Bölüm 3: Kurumsal Kimlik & Hizmet Detayları */}
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-slate-900">
                    03. Misyon, Vizyon, Ekip ve Hizmet Detayları
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="bp-mission" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Misyon
                    </label>
                    <textarea
                      id="bp-mission"
                      rows={3}
                      value={draft.mission}
                      onChange={(e) => handleFieldChange('mission', e.target.value)}
                      placeholder="İşletmenizin varoluş amacı ve müşteriye sunduğu temel değer..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="bp-vision" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Vizyon
                    </label>
                    <textarea
                      id="bp-vision"
                      rows={3}
                      value={draft.vision}
                      onChange={(e) => handleFieldChange('vision', e.target.value)}
                      placeholder="Gelecekte ulaşmak istediğiniz konum ve hedefler..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="bp-employees" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Çalışanlar ve Ekip Yapısı
                  </label>
                  <textarea
                    id="bp-employees"
                    rows={2}
                    value={draft.employees}
                    onChange={(e) => handleFieldChange('employees', e.target.value)}
                    placeholder="Örn. 8 kişilik uzman kadro, müşteri deneyimi sorumlusu, yanıt sonu imzası..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                  />
                </div>

                <div>
                  <label htmlFor="bp-services" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Verilen Hizmetin Detaylı Açıklaması <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    id="bp-services"
                    rows={4}
                    value={draft.detailedServices}
                    onChange={(e) => handleFieldChange('detailedServices', e.target.value)}
                    placeholder="Sunduğunuz tüm ürün/hizmetleri, uzmanlık alanlarınızı ve süreçlerinizi detaylı yazın..."
                    className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 ${
                      errors.detailedServices ? 'border-red-400' : 'border-slate-300 focus:border-teal-600'
                    }`}
                  />
                  {errors.detailedServices && (
                    <p className="mt-1 text-xs text-red-600">{errors.detailedServices}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="bp-uvp" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Öne Çıkan Farklar ve Değer Önerisi (Ek Bilgi)
                    </label>
                    <textarea
                      id="bp-uvp"
                      rows={3}
                      value={draft.uniqueValueProps}
                      onChange={(e) => handleFieldChange('uniqueValueProps', e.target.value)}
                      placeholder="Rakiplerden sizi ayıran özellikler (garanti, hız, organik ürün, ücretsiz keşif vb.)"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="bp-tone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Marka İletişim Tonu ve Müşteri Sözü (Ek Bilgi)
                    </label>
                    <textarea
                      id="bp-tone"
                      rows={3}
                      value={draft.brandToneNotes}
                      onChange={(e) => handleFieldChange('brandToneNotes', e.target.value)}
                      placeholder="Örn. 'Siz' diliyle sıcak hitap, telafi politikası, imza tercihi..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="bp-faq" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Sık Sorulan Sorular ve Önemli Notlar (Ek Bilgi)
                  </label>
                  <textarea
                    id="bp-faq"
                    rows={2}
                    value={draft.faqNotes}
                    onChange={(e) => handleFieldChange('faqNotes', e.target.value)}
                    placeholder="Otopark, erişilebilirlik, ödeme yöntemleri, evcil hayvan politikası vb."
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                  />
                </div>
              </section>

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleDownloadMarkdown}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  .md Olarak İndir
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  Profili Kaydet ve .md Oluştur
                </button>
              </div>
            </div>

            {/* Canlı MD Önizleme */}
            <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4 lg:sticky lg:top-6">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">Canlı .md Önizleme</h3>
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap cursor-pointer"
                >
                  {copiedMd ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Kopyalandı
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Kopyala
                    </>
                  )}
                </button>
              </div>
              <pre className="font-mono text-[11px] leading-relaxed text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5 max-h-[540px] overflow-y-auto whitespace-pre-wrap break-words">
                {generateBusinessMarkdown(draft)}
              </pre>
            </aside>
          </div>
        </form>
      )}
    </div>
  );
};
