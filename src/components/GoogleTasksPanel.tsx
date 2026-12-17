import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Circle,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { GoogleTaskItem, GoogleTaskList } from '../types';

interface GoogleTasksPanelProps {
  isCheckingAuth: boolean;
  needsAuth: boolean;
  isLoggingIn: boolean;
  authNotice: string | null;
  user: User | null;
  taskLists: GoogleTaskList[];
  selectedListId: string;
  tasks: GoogleTaskItem[];
  isLoadingTasks: boolean;
  tasksError: string | null;
  pendingTaskDraft: { title: string; notes: string } | null;
  onClearPendingDraft: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onSelectList: (listId: string) => void;
  onRefreshTasks: () => void;
  onRequestCreateTask: (title: string, notes: string) => void;
  onRequestToggleTask: (task: GoogleTaskItem) => void;
  onRequestDeleteTask: (task: GoogleTaskItem) => void;
}

const GoogleLogoSvg: React.FC = () => (
  <svg
    version="1.1"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 48 48"
    className="block w-full h-full"
    aria-hidden="true"
  >
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
    <path fill="none" d="M0 0h48v48H0z" />
  </svg>
);

export const GoogleTasksPanel: React.FC<GoogleTasksPanelProps> = ({
  isCheckingAuth,
  needsAuth,
  isLoggingIn,
  authNotice,
  user,
  taskLists,
  selectedListId,
  tasks,
  isLoadingTasks,
  tasksError,
  pendingTaskDraft,
  onClearPendingDraft,
  onSignIn,
  onSignOut,
  onSelectList,
  onRefreshTasks,
  onRequestCreateTask,
  onRequestToggleTask,
  onRequestDeleteTask,
}) => {
  const [newTitle, setNewTitle] = useState(pendingTaskDraft?.title || '');
  const [newNotes, setNewNotes] = useState(pendingTaskDraft?.notes || '');
  const [formError, setFormError] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'open' | 'completed'>('all');

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setFormError('Görev başlığı boş bırakılamaz.');
      return;
    }
    setFormError(null);
    onRequestCreateTask(newTitle.trim(), newNotes.trim());
    setNewTitle('');
    setNewNotes('');
    onClearPendingDraft();
  };

  if (isCheckingAuth) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 text-teal-700 animate-spin" aria-hidden="true" />
        <p className="text-sm text-slate-600">Google Tasks bağlantı durumu kontrol ediliyor...</p>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <div className="space-y-6">
        <div className="space-y-1.5 border-b border-slate-200 pb-6 max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Google Tasks Aksiyon Yönetimi
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Müşteri yorumlarından, rakip analizinden ve SEO/AEO/GEO raporlarından çıkan iyileştirme önerilerini doğrudan kendi Google Tasks hesabınızda takip edin.
          </p>
        </div>

        {pendingTaskDraft && (
          <div className="px-5 py-4 bg-teal-50/70 border border-teal-200 rounded-xl space-y-1">
            <p className="text-xs font-bold text-teal-900">
              Eklenmeyi Bekleyen Aksiyon Görevi
            </p>
            <p className="text-sm text-teal-950 font-medium">{pendingTaskDraft.title}</p>
            <p className="text-xs text-teal-800">
              Google hesabınızla bağlandığınızda bu görevi tek tıkla listenize kaydedebilirsiniz.
            </p>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 max-w-2xl space-y-6">
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-slate-900">
              Google Tasks Hesabınızı Bağlayın
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Bağlandığınızda yalnızca <strong>Google Tasks</strong> görev listelerinize erişilir; yeni görev ekleme, tamamlama veya silme işlemleri her zaman sizin açık onayınızla gerçekleştirilir.
            </p>
          </div>

          <ul className="space-y-2 text-xs text-slate-600 list-disc pl-4">
            <li>Mevcut Google Tasks listelerinizi canlı olarak görüntüleyin.</li>
            <li>Olumsuz müşteri yorumları için takip görevi oluşturun.</li>
            <li>Rakip analizi ve SEO/AEO/GEO önerilerini ekibinizin aksiyon planına aktarın.</li>
          </ul>

          {authNotice && (
            <div role="alert" className="px-4 py-3 text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-lg">
              {authNotice}
            </div>
          )}

          <div className="pt-1">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isLoggingIn}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <GoogleLogoSvg />
                </div>
                <span className="gsi-material-button-contents">
                  {isLoggingIn ? 'Bağlanılıyor...' : 'Google ile Giriş Yap'}
                </span>
              </div>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const filteredTasks = tasks.filter((t) => {
    if (filterMode === 'open') return t.status !== 'completed';
    if (filterMode === 'completed') return t.status === 'completed';
    return true;
  });

  const openCount = tasks.filter((t) => t.status !== 'completed').length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Google Tasks Aksiyon Listesi
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
            <span>Bağlı hesap: {user?.email || user?.displayName || 'Google Hesabı'}</span>
            <span aria-hidden="true">·</span>
            <span>{openCount} açık görev</span>
            <span aria-hidden="true">·</span>
            <span>{completedCount} tamamlandı</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRefreshTasks}
            disabled={isLoadingTasks}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingTasks ? 'animate-spin' : ''}`} aria-hidden="true" />
            Yenile
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Çıkış Yap
          </button>
        </div>
      </div>

      {tasksError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs bg-red-50 border border-red-200 text-red-800 rounded-lg"
        >
          <span>{tasksError}</span>
          <button
            type="button"
            onClick={onRefreshTasks}
            className="font-semibold underline whitespace-nowrap cursor-pointer"
          >
            Tekrar Dene
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Yeni Görev Formu */}
        <form
          onSubmit={handleSubmitNew}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            Yeni Aksiyon Görevi Ekle
          </h2>

          {taskLists.length > 0 && (
            <div>
              <label htmlFor="gt-list-select" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Hedef Google Tasks Listesi
              </label>
              <select
                id="gt-list-select"
                value={selectedListId}
                onChange={(e) => onSelectList(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
              >
                {taskLists.map((list) => (
                  <option key={list.id} value={list.id}>
                    {list.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="gt-new-title" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Görev Başlığı <span className="text-red-600">*</span>
            </label>
            <input
              id="gt-new-title"
              type="text"
              value={newTitle}
              onChange={(e) => {
                setNewTitle(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Örn. Google İşletme Profiline yeni mekan fotoğrafları yükle"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
            />
          </div>

          <div>
            <label htmlFor="gt-new-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Açıklama / Notlar
            </label>
            <textarea
              id="gt-new-notes"
              rows={3}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="İlgili yorum, rakip veya SEO/AEO/GEO notu..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
            />
          </div>

          {formError && (
            <p role="alert" className="text-xs text-red-600">
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Google Tasks&apos;a Görev Ekle
          </button>
        </form>

        {/* Görev Listesi */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              Görevler ({filteredTasks.length})
            </h2>

            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'Tümü' },
                  { id: 'open', label: 'Açık' },
                  { id: 'completed', label: 'Tamamlanan' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    filterMode === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {isLoadingTasks ? (
            <div className="space-y-3 py-4" aria-busy="true">
              <div className="h-12 bg-slate-100 rounded-lg animate-pulse" />
              <div className="h-12 bg-slate-100 rounded-lg animate-pulse" />
              <div className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 rounded-lg bg-slate-50/50">
              <p className="text-sm font-semibold text-slate-800">Bu görünümde görev bulunmuyor</p>
              <p className="text-xs text-slate-500">
                Soldaki formdan yeni görev ekleyebilir veya analiz raporlarındaki önerileri tek tıkla aktarabilirsiniz.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {filteredTasks.map((task) => {
                const isDone = task.status === 'completed';
                return (
                  <li key={task.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => onRequestToggleTask(task)}
                        aria-label={
                          isDone
                            ? `"${task.title}" görevini tekrar aç`
                            : `"${task.title}" görevini tamamlandı olarak işaretle`
                        }
                        className="mt-0.5 text-slate-400 hover:text-teal-700 transition-colors cursor-pointer shrink-0"
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <Circle className="w-5 h-5" aria-hidden="true" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium break-words ${
                            isDone ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.notes && (
                          <p className="text-xs text-slate-500 mt-0.5 break-words">{task.notes}</p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRequestDeleteTask(task)}
                      aria-label={`"${task.title}" görevini sil`}
                      className="p-1.5 text-slate-400 hover:text-red-600 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
