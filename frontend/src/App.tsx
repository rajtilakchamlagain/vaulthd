import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { api } from './lib/api';
import { Navbar, ToastContainer } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { VideoStudio } from './components/VideoStudio';
import { PlaylistStudio } from './components/PlaylistStudio';
import { GalleryView } from './components/GalleryView';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { QueueDrawer } from './components/QueueDrawer';
import { MarketingSections } from './components/MarketingSections';
import type {
  ActiveTab,
  DownloadTask,
  GalleryItem,
  GalleryStats,
  InspectResult,
  PlaylistItem,
  PlaylistMetadata,
  QualityPreset,
  ToastMessage,
  VideoMetadata,
} from './types';

const EMPTY_STATS: GalleryStats = {
  total_items: 0,
  video_count: 0,
  audio_count: 0,
  uhd_count: 0,
  favorite_count: 0,
  playlist_count: 0,
  total_bytes: 0,
  total_duration_seconds: 0,
  resolution_breakdown: {},
};

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('vaulthd-theme');
    return saved ? saved === 'dark' : true;
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('discover');
  const [url, setUrl] = useState('');
  const [defaultQuality, setDefaultQuality] = useState<QualityPreset>('max');
  const [inspectResult, setInspectResult] = useState<InspectResult | null>(null);
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [isEnqueuing, setIsEnqueuing] = useState(false);

  const [tasks, setTasks] = useState<DownloadTask[]>([]);
  const [queueOpen, setQueueOpen] = useState(false);

  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [galleryStats, setGalleryStats] = useState<GalleryStats>(EMPTY_STATS);
  const [playingItem, setPlayingItem] = useState<GalleryItem | null>(null);

  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [ffmpegAvailable, setFfmpegAvailable] = useState<boolean | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimers = useRef<number[]>([]);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      const timer = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
      toastTimers.current.push(timer);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('vaulthd-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const refreshGallery = useCallback(async () => {
    try {
      const res = await api.listGallery();
      setGalleryItems(res.items);
      setGalleryStats(res.stats);
    } catch {
      // Backend might be offline in static preview
    }
  }, []);

  // Health check + initial data + SSE subscription
  useEffect(() => {
    let cleanupEvents: (() => void) | undefined;

    api
      .health()
      .then((res) => {
        setBackendOnline(true);
        setFfmpegAvailable(res.ffmpeg_available);
        refreshGallery();

        cleanupEvents = api.subscribeEvents({
          onSnapshot: (snapshot) => setTasks(snapshot),
          onTaskUpdate: (updated) => {
            setTasks((prev) => {
              const idx = prev.findIndex((t) => t.task_id === updated.task_id);
              if (idx === -1) return [updated, ...prev];
              const copy = [...prev];
              copy[idx] = updated;
              return copy;
            });
          },
          onGalleryUpdated: (item) => {
            refreshGallery();
            pushToast('success', 'Saved to Gallery', `${item.title} (${item.quality_label})`);
          },
          onTasksCleared: () => {
            setTasks((prev) =>
              prev.filter(
                (t) =>
                  t.status === 'queued' ||
                  t.status === 'fetching' ||
                  t.status === 'downloading' ||
                  t.status === 'merging'
              )
            );
          },
        });
      })
      .catch(() => {
        setBackendOnline(false);
      });

    return () => {
      cleanupEvents?.();
      toastTimers.current.forEach((id) => window.clearTimeout(id));
    };
  }, [pushToast, refreshGallery]);

  const activeDownloadCount = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.status === 'queued' ||
          t.status === 'fetching' ||
          t.status === 'downloading' ||
          t.status === 'merging'
      ).length,
    [tasks]
  );

  const handleInspect = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? url).trim();
    if (!target) return;
    setIsInspecting(true);
    setInspectError(null);
    setActiveTab('discover');
    try {
      const result = await api.inspect(target);
      setInspectResult(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to analyze this YouTube link.';
      setInspectError(msg);
      setInspectResult(null);
    } finally {
      setIsInspecting(false);
    }
  };

  const handleDownloadVideo = async (quality: QualityPreset, video: VideoMetadata) => {
    setIsEnqueuing(true);
    try {
      await api.enqueueDownload({
        url: video.url,
        title: video.title,
        channel: video.channel,
        thumbnail: video.thumbnail,
        duration: video.duration,
        video_id: video.id,
        quality,
      });
      setQueueOpen(true);
      pushToast('info', 'Added to Download Queue', video.title);
    } catch (err) {
      pushToast('error', 'Download failed', err instanceof Error ? err.message : undefined);
    } finally {
      setIsEnqueuing(false);
    }
  };

  const handleDownloadPlaylistSelected = async (
    items: { item: PlaylistItem; quality: QualityPreset }[],
    playlist: PlaylistMetadata
  ) => {
    if (items.length === 0) return;
    setIsEnqueuing(true);
    try {
      await api.enqueueBatch(
        items.map(({ item, quality }) => ({
          url: item.url,
          title: item.title,
          channel: item.channel || playlist.channel,
          thumbnail: item.thumbnail,
          duration: item.duration,
          video_id: item.id,
          quality,
          playlist_id: playlist.id,
          playlist_title: playlist.title,
        })),
        playlist.title
      );
      setQueueOpen(true);
      pushToast(
        'info',
        `Queued ${items.length} video${items.length > 1 ? 's' : ''}`,
        `From "${playlist.title}"`
      );
    } catch (err) {
      pushToast('error', 'Batch queue failed', err instanceof Error ? err.message : undefined);
    } finally {
      setIsEnqueuing(false);
    }
  };

  const handleCancelTask = async (taskId: string) => {
    try {
      await api.cancelDownload(taskId);
    } catch {
      pushToast('error', 'Could not cancel task');
    }
  };

  const handleClearFinished = async () => {
    try {
      await api.clearFinishedDownloads();
    } catch {
      pushToast('error', 'Could not clear queue');
    }
  };

  const handleOpenGalleryItem = async (galleryItemId: string) => {
    setQueueOpen(false);
    setActiveTab('gallery');
    const existing = galleryItems.find((i) => i.id === galleryItemId);
    if (existing) {
      setPlayingItem(existing);
      return;
    }
    try {
      const res = await api.listGallery();
      setGalleryItems(res.items);
      setGalleryStats(res.stats);
      const found = res.items.find((i) => i.id === galleryItemId);
      if (found) setPlayingItem(found);
    } catch {
      // ignore
    }
  };

  const handleToggleFavorite = async (item: GalleryItem) => {
    try {
      const updated = await api.updateGalleryItem(item.id, { is_favorite: !item.is_favorite });
      setGalleryItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      if (playingItem?.id === updated.id) setPlayingItem(updated);
      refreshGallery();
    } catch {
      pushToast('error', 'Could not update favorite');
    }
  };

  const handleDeleteGalleryItem = async (item: GalleryItem) => {
    try {
      await api.deleteGalleryItem(item.id);
      if (playingItem?.id === item.id) setPlayingItem(null);
      await refreshGallery();
      pushToast('info', 'Removed from Gallery', item.title);
    } catch {
      pushToast('error', 'Could not delete item');
    }
  };

  const handleBulkZip = async (ids: string[], archiveName?: string) => {
    try {
      await api.exportZip(ids, archiveName || 'vaulthd-playlist');
      pushToast('success', 'ZIP archive ready', `${ids.length} files packed.`);
    } catch {
      pushToast('error', 'ZIP export failed');
    }
  };

  const handleBulkDelete = async (ids: string[]) => {
    await Promise.allSettled(ids.map((id) => api.deleteGalleryItem(id)));
    await refreshGallery();
    pushToast('info', `Deleted ${ids.length} item${ids.length > 1 ? 's' : ''}`);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen">
        <Navbar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          galleryCount={galleryStats.total_items}
          activeDownloadCount={activeDownloadCount}
          onOpenQueue={() => setQueueOpen(true)}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((d) => !d)}
          backendOnline={backendOnline}
        />

        <main>
          <div className={activeTab === 'discover' ? 'block' : 'hidden'}>
            <HeroSection
              url={url}
              onUrlChange={setUrl}
              defaultQuality={defaultQuality}
              onDefaultQualityChange={setDefaultQuality}
              onInspect={handleInspect}
              isLoading={isInspecting}
              error={inspectError}
              onClearError={() => setInspectError(null)}
              compact={Boolean(inspectResult)}
              ffmpegAvailable={ffmpegAvailable}
            />

            {inspectResult?.type === 'video' && (
              <VideoStudio
                video={inspectResult}
                defaultQuality={defaultQuality}
                onDownload={handleDownloadVideo}
                isEnqueuing={isEnqueuing}
              />
            )}

            {inspectResult?.type === 'playlist' && (
              <PlaylistStudio
                playlist={inspectResult}
                defaultQuality={defaultQuality}
                onDownloadSelected={handleDownloadPlaylistSelected}
                isEnqueuing={isEnqueuing}
                active={activeTab === 'discover'}
              />
            )}

            <MarketingSections />
          </div>

          <div className={activeTab === 'gallery' ? 'block' : 'hidden'}>
            <GalleryView
              items={galleryItems}
              stats={galleryStats}
              onPlay={setPlayingItem}
              onToggleFavorite={handleToggleFavorite}
              onDelete={handleDeleteGalleryItem}
              onBulkZip={handleBulkZip}
              onBulkDelete={handleBulkDelete}
              onJumpToDownloader={() => setActiveTab('discover')}
              active={activeTab === 'gallery'}
            />
          </div>
        </main>

        <QueueDrawer
          open={queueOpen}
          onClose={() => setQueueOpen(false)}
          tasks={tasks}
          onCancel={handleCancelTask}
          onClearFinished={handleClearFinished}
          onOpenGalleryItem={handleOpenGalleryItem}
        />

        <VideoPlayerModal
          item={playingItem}
          onClose={() => setPlayingItem(null)}
          onToggleFavorite={handleToggleFavorite}
          onDelete={handleDeleteGalleryItem}
          onNotify={(title, desc) => pushToast('info', title, desc)}
        />

        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    </MotionConfig>
  );
}
