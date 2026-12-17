import React, { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import type { User } from 'firebase/auth';
import {
  CheckSquare,
  Compass,
  FileText,
  Globe,
  Menu,
  MessageSquareText,
  X,
} from 'lucide-react';
import { BusinessProfilePanel } from './components/BusinessProfilePanel';
import { CompetitorMapPanel } from './components/CompetitorMapPanel';
import { ConfirmActionModal, type ConfirmModalState } from './components/ConfirmActionModal';
import { GoogleTasksPanel } from './components/GoogleTasksPanel';
import { ReviewResponderPanel } from './components/ReviewResponderPanel';
import { SeoAuditPanel } from './components/SeoAuditPanel';
import type {
  BusinessProfile,
  CompetitorAnalysisResult,
  GoogleTaskItem,
  GoogleTaskList,
  NavTab,
  NearbyCompetitor,
  SavedReplyRecord,
  SelectedPlaceData,
  SeoAnalysisResult,
} from './types';
import {
  calculateProfileCompleteness,
  createEmptyBusinessProfile,
} from './utils/businessMarkdown';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './utils/googleAuth';
import {
  createGoogleTask,
  deleteGoogleTask,
  listTaskLists,
  listTasks,
  updateGoogleTaskStatus,
  WorkspaceAuthError,
} from './utils/googleTasksApi';

const STORAGE_PROFILE_KEY = 'haritayanit_business_profile_v1';
const STORAGE_MARKDOWN_KEY = 'haritayanit_business_md_v1';
const STORAGE_HISTORY_KEY = 'haritayanit_reply_history_v1';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'reviews', label: 'Yorum Yanıtlayıcı', icon: MessageSquareText },
  { id: 'profile', label: 'İşletme Profili (.md)', icon: FileText },
  { id: 'competitors', label: 'Rakip & Harita', icon: Compass },
  { id: 'seo', label: 'SEO / AEO / GEO', icon: Globe },
  { id: 'tasks', label: 'Google Tasks', icon: CheckSquare },
];

const TAB_BREADCRUMBS: Record<NavTab, string> = {
  reviews: 'Yorum Yanıtlayıcı',
  profile: 'İşletme Profili (.md)',
  competitors: 'Rakip & Harita Analizi',
  seo: 'Web Sitesi SEO / AEO / GEO',
  tasks: 'Google Tasks Aksiyonları',
};

function loadStoredProfile(): BusinessProfile {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
    if (!raw) return createEmptyBusinessProfile();
    return { ...createEmptyBusinessProfile(), ...(JSON.parse(raw) as Partial<BusinessProfile>) };
  } catch {
    return createEmptyBusinessProfile();
  }
}

function loadStoredMarkdown(): string {
  try {
    return localStorage.getItem(STORAGE_MARKDOWN_KEY) || '';
  } catch {
    return '';
  }
}

function loadStoredHistory(): SavedReplyRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('reviews');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // İşletme profili ve MD dosyası state
  const [profile, setProfile] = useState<BusinessProfile>(loadStoredProfile);
  const [businessMarkdown, setBusinessMarkdown] = useState<string>(loadStoredMarkdown);
  const [replyHistory, setReplyHistory] = useState<SavedReplyRecord[]>(loadStoredHistory);

  // Seçili Google Maps işletmesi ve analiz sonuçları
  const [selectedPlace, setSelectedPlace] = useState<SelectedPlaceData | null>(null);
  const [competitors, setCompetitors] = useState<NearbyCompetitor[]>([]);
  const [competitorAnalysis, setCompetitorAnalysis] = useState<CompetitorAnalysisResult | null>(null);
  const [seoAnalysis, setSeoAnalysis] = useState<SeoAnalysisResult | null>(null);

  // Google Tasks Workspace Auth & State
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const [taskLists, setTaskLists] = useState<GoogleTaskList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [tasks, setTasks] = useState<GoogleTaskItem[]>([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [pendingTaskDraft, setPendingTaskDraft] = useState<{ title: string; notes: string } | null>(
    null
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Onay Modalı (Google Tasks mutasyonları için zorunlu)
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(null);
  const [isModalBusy, setIsModalBusy] = useState(false);

  // Demo Key Quota event listener
  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Toast otomatik temizleyici
  useEffect(() => {
    if (!toastMessage) return;
    const id = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(id);
  }, [toastMessage]);

  const handleWorkspaceAuthError = useCallback((err: unknown) => {
    if (err instanceof WorkspaceAuthError) {
      clearAccessToken();
      setAccessToken(null);
      setNeedsAuth(true);
      setAuthNotice(err.message);
      return true;
    }
    return false;
  }, []);

  const loadTasksForList = useCallback(
    async (tokenStr: string, listId: string) => {
      if (!listId) return;
      setIsLoadingTasks(true);
      setTasksError(null);
      try {
        const items = await listTasks(tokenStr, listId);
        setTasks(items);
      } catch (err) {
        if (!handleWorkspaceAuthError(err)) {
          setTasksError(err instanceof Error ? err.message : 'Görevler yüklenemedi.');
        }
      } finally {
        setIsLoadingTasks(false);
      }
    },
    [handleWorkspaceAuthError]
  );

  const loadWorkspaceListsAndTasks = useCallback(
    async (tokenStr: string) => {
      setIsLoadingTasks(true);
      setTasksError(null);
      try {
        const lists = await listTaskLists(tokenStr);
        setTaskLists(lists);
        const targetId = lists[0]?.id || '';
        setSelectedListId(targetId);
        if (targetId) {
          const items = await listTasks(tokenStr, targetId);
          setTasks(items);
        } else {
          setTasks([]);
        }
      } catch (err) {
        if (!handleWorkspaceAuthError(err)) {
          setTasksError(err instanceof Error ? err.message : 'Google Tasks listeleri alınamadı.');
        }
      } finally {
        setIsLoadingTasks(false);
      }
    },
    [handleWorkspaceAuthError]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, tokenStr) => {
        setGoogleUser(signedInUser);
        setAccessToken(tokenStr);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        void loadWorkspaceListsAndTasks(tokenStr);
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, [loadWorkspaceListsAndTasks]);

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setAccessToken(result.accessToken);
        setNeedsAuth(false);
        await loadWorkspaceListsAndTasks(result.accessToken);
      }
    } catch (err) {
      console.error('Google sign-in error:', err);
      setAuthNotice(
        'Giriş iptal edildi veya açılır pencere engellendi. Lütfen tarayıcı açılır pencerelerine izin verip tekrar deneyin.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await logoutGoogle();
    setGoogleUser(null);
    setAccessToken(null);
    setTaskLists([]);
    setTasks([]);
    setSelectedListId('');
    setNeedsAuth(true);
  };

  const handleSaveProfile = (nextProfile: BusinessProfile, nextMarkdown: string) => {
    setProfile(nextProfile);
    setBusinessMarkdown(nextMarkdown);
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(nextProfile));
      localStorage.setItem(STORAGE_MARKDOWN_KEY, nextMarkdown);
    } catch {
      // Storage quota fallback
    }
  };

  const handlePlaceSelected = (place: SelectedPlaceData) => {
    setSelectedPlace(place);
    setCompetitors([]);
  };

  const handleSaveReplyRecord = (record: SavedReplyRecord) => {
    setReplyHistory((prev) => {
      const next = [record, ...prev].slice(0, 30);
      try {
        localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(next));
      } catch {
        // ignore storage error
      }
      return next;
    });
  };

  const handleDeleteReplyRecord = (id: string) => {
    setReplyHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      try {
        localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Explicit confirmation before any Google Tasks mutation
  const requestCreateTask = (title: string, notes: string) => {
    if (!accessToken || !selectedListId) {
      setPendingTaskDraft({ title, notes });
      setActiveTab('tasks');
      return;
    }

    const listTitle = taskLists.find((l) => l.id === selectedListId)?.title || 'Görev Listem';
    setConfirmModal({
      title: "Google Tasks'a Yeni Görev Eklensin mi?",
      description: `"${listTitle}" listenize aşağıdaki yeni aksiyon görevi eklenecektir.`,
      detailText: notes ? `${title} — ${notes}` : title,
      confirmLabel: 'Görevi Ekle',
      onConfirm: async () => {
        setIsModalBusy(true);
        try {
          const created = await createGoogleTask(accessToken, selectedListId, {
            title,
            notes: notes || undefined,
          });
          setTasks((prev) => [created, ...prev]);
          setConfirmModal(null);
          setToastMessage('Görev Google Tasks listenize eklendi.');
        } catch (err) {
          setConfirmModal(null);
          if (!handleWorkspaceAuthError(err)) {
            setTasksError(err instanceof Error ? err.message : 'Görev eklenemedi.');
          }
        } finally {
          setIsModalBusy(false);
        }
      },
    });
  };

  const requestToggleTask = (task: GoogleTaskItem) => {
    if (!accessToken || !selectedListId) return;
    const nextStatus = task.status === 'completed' ? 'needsAction' : 'completed';

    setConfirmModal({
      title:
        nextStatus === 'completed'
          ? 'Görev Tamamlandı Olarak İşaretlensin mi?'
          : 'Görev Yeniden Açılsın mı?',
      description:
        nextStatus === 'completed'
          ? 'Bu görev Google Tasks hesabınızda tamamlandı durumuna geçirilecektir.'
          : 'Bu görev Google Tasks hesabınızda tekrar açık görev durumuna alınacaktır.',
      detailText: task.title,
      confirmLabel: nextStatus === 'completed' ? 'Tamamlandı İşaretle' : 'Tekrar Aç',
      onConfirm: async () => {
        setIsModalBusy(true);
        try {
          const updated = await updateGoogleTaskStatus(
            accessToken,
            selectedListId,
            task,
            nextStatus
          );
          setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
          setConfirmModal(null);
          setToastMessage('Görev durumu güncellendi.');
        } catch (err) {
          setConfirmModal(null);
          if (!handleWorkspaceAuthError(err)) {
            setTasksError(err instanceof Error ? err.message : 'Görev durumu güncellenemedi.');
          }
        } finally {
          setIsModalBusy(false);
        }
      },
    });
  };

  const requestDeleteTask = (task: GoogleTaskItem) => {
    if (!accessToken || !selectedListId) return;
    setConfirmModal({
      title: "Görev Google Tasks'tan Silinsin mi?",
      description: 'Bu işlem kalıcıdır ve görevi Google Tasks hesabınızdan siler.',
      detailText: task.title,
      confirmLabel: 'Kalıcı Olarak Sil',
      isDestructive: true,
      onConfirm: async () => {
        setIsModalBusy(true);
        try {
          await deleteGoogleTask(accessToken, selectedListId, task.id);
          setTasks((prev) => prev.filter((t) => t.id !== task.id));
          setConfirmModal(null);
          setToastMessage('Görev Google Tasks listenizden silindi.');
        } catch (err) {
          setConfirmModal(null);
          if (!handleWorkspaceAuthError(err)) {
            setTasksError(err instanceof Error ? err.message : 'Görev silinemedi.');
          }
        } finally {
          setIsModalBusy(false);
        }
      },
    });
  };

  const profileStats = calculateProfileCompleteness(profile, businessMarkdown);
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  const appShell = (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Required Google Maps Demo Key Quota Banner */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Masaüstü Sol Kenar Çubuğu (260px) */}
        <aside className="hidden lg:flex lg:flex-col lg:w-[260px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white border-r border-slate-200">
          <div className="h-16 px-6 flex items-center border-b border-slate-200">
            <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap">
              HaritaYanıt
            </span>
          </div>

          <nav aria-label="Ana menü" className="flex-1 px-3 py-5 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-teal-50 text-teal-900 font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-200 space-y-2 text-xs text-slate-600">
            <div className="font-semibold text-slate-900 truncate">
              {selectedPlace?.displayName || profile.businessName || 'İşletme Tanımlanmadı'}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              Profil (.md): %{profileStats.percent}
              {' · '}
              {needsAuth ? 'Tasks bağlı değil' : 'Tasks bağlı'}
            </div>
          </div>
        </aside>

        {/* Mobil Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 w-64 max-w-[80vw] bg-white border-r border-slate-200 flex flex-col">
              <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200">
                <span className="font-display text-base font-extrabold text-slate-900">
                  HaritaYanıt
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Menüyü kapat"
                  className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <nav aria-label="Mobil menü" className="p-3 space-y-1 flex-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-teal-50 text-teal-900 font-semibold'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        {/* Ana İçerik Alanı */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 lg:h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Menüyü aç"
                className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </button>
              <nav aria-label="İçerik yolu" className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
                <span className="font-display font-bold text-slate-900 lg:hidden whitespace-nowrap">
                  HaritaYanıt
                </span>
                <span className="text-slate-300 lg:hidden" aria-hidden="true">/</span>
                <span className="hidden lg:inline text-slate-500 whitespace-nowrap">Çalışma Alanı</span>
                <span className="hidden lg:inline text-slate-300" aria-hidden="true">/</span>
                <span className="font-semibold text-slate-900 truncate">
                  {TAB_BREADCRUMBS[activeTab]}
                </span>
              </nav>
            </div>

            <div className="shrink-0">
              {activeTab !== 'profile' ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {profileStats.hasContext ? 'İşletme .md Düzenle' : 'İşletme .md Ekle'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveTab('reviews')}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Yorum Yanıtla
                </button>
              )}
            </div>
          </header>

          {toastMessage && (
            <div
              role="status"
              className="mx-4 sm:mx-8 mt-4 px-4 py-2.5 text-xs font-medium bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg"
            >
              {toastMessage}
            </div>
          )}

          <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
            {activeTab === 'reviews' && (
              <ReviewResponderPanel
                profile={profile}
                businessMarkdown={businessMarkdown}
                selectedPlace={selectedPlace}
                onPlaceSelected={handlePlaceSelected}
                onClearPlace={() => setSelectedPlace(null)}
                replyHistory={replyHistory}
                onSaveReplyRecord={handleSaveReplyRecord}
                onDeleteReplyRecord={handleDeleteReplyRecord}
                onNavigateProfile={() => setActiveTab('profile')}
                onQueueGoogleTask={requestCreateTask}
              />
            )}

            {activeTab === 'profile' && (
              <BusinessProfilePanel
                profile={profile}
                rawMarkdown={businessMarkdown}
                onSaveProfile={handleSaveProfile}
                onProceedToReviews={() => setActiveTab('reviews')}
              />
            )}

            {activeTab === 'competitors' && (
              <CompetitorMapPanel
                profile={profile}
                businessMarkdown={businessMarkdown}
                selectedPlace={selectedPlace}
                onPlaceSelected={handlePlaceSelected}
                onClearPlace={() => {
                  setSelectedPlace(null);
                  setCompetitors([]);
                }}
                competitors={competitors}
                onCompetitorsLoaded={setCompetitors}
                analysisResult={competitorAnalysis}
                onAnalysisComplete={setCompetitorAnalysis}
                onQueueGoogleTask={requestCreateTask}
              />
            )}

            {activeTab === 'seo' && (
              <SeoAuditPanel
                profile={profile}
                businessMarkdown={businessMarkdown}
                selectedPlace={selectedPlace}
                seoResult={seoAnalysis}
                onSeoComplete={setSeoAnalysis}
                onQueueGoogleTask={requestCreateTask}
              />
            )}

            {activeTab === 'tasks' && (
              <GoogleTasksPanel
                isCheckingAuth={isCheckingAuth}
                needsAuth={needsAuth}
                isLoggingIn={isLoggingIn}
                authNotice={authNotice}
                user={googleUser}
                taskLists={taskLists}
                selectedListId={selectedListId}
                tasks={tasks}
                isLoadingTasks={isLoadingTasks}
                tasksError={tasksError}
                pendingTaskDraft={pendingTaskDraft}
                onClearPendingDraft={() => setPendingTaskDraft(null)}
                onSignIn={() => void handleGoogleSignIn()}
                onSignOut={() => void handleGoogleSignOut()}
                onSelectList={(listId) => {
                  setSelectedListId(listId);
                  if (accessToken) void loadTasksForList(accessToken, listId);
                }}
                onRefreshTasks={() => {
                  if (accessToken && selectedListId) {
                    void loadTasksForList(accessToken, selectedListId);
                  } else if (accessToken) {
                    void loadWorkspaceListsAndTasks(accessToken);
                  }
                }}
                onRequestCreateTask={requestCreateTask}
                onRequestToggleTask={requestToggleTask}
                onRequestDeleteTask={requestDeleteTask}
              />
            )}
          </main>
        </div>
      </div>

      <ConfirmActionModal
        modal={confirmModal}
        isBusy={isModalBusy}
        onClose={() => setConfirmModal(null)}
      />
    </div>
  );

  if (!mapsApiKey) {
    return appShell;
  }

  return (
    <APIProvider
      apiKey={mapsApiKey}
      language="tr"
      region="TR"
    >
      {appShell}
    </APIProvider>
  );
}
