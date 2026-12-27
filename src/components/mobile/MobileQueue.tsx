import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Crosshair,
  GripVertical,
  ListMusic,
  Plus,
  Search,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { MediaArtwork } from '../NeutralCover';
import { useNexus } from '../../context/NexusContext';
import { formatDuration } from '../../utils/classifier';
import { MobileSurfacePalette } from '../../utils/mobileMusicData';
import { formatQueueSourceLabel, paginateQueueSlice } from '../../utils/queueManager';

interface MobileQueueProps {
  open: boolean;
  onClose: () => void;
  palette: MobileSurfacePalette;
}

const PAGE_STEP = 40;

export const MobileQueue: React.FC<MobileQueueProps> = ({ open, onClose, palette }) => {
  const {
    queue,
    queueSource,
    currentMedia,
    repeat,
    playItem,
    removeFromQueue,
    reorderQueue,
    clearQueue,
    queueSlots,
    activeQueueSlotId,
    createQueueSlot,
    switchQueueSlot,
    deleteQueueSlot,
    applyFlowModeToQueue,
    saveQueueAsPlaylist,
  } = useNexus();
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dropIdx, setDropIdx] = useState<number | null>(null);
  const [filterText, setFilterText] = useState('');
  const [newSlotOpen, setNewSlotOpen] = useState(false);
  const [newSlotName, setNewSlotName] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_STEP);
  const activeItemRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  const activeQueueIndex = useMemo(
    () => (currentMedia ? queue.findIndex((item) => item.id === currentMedia.id) : -1),
    [currentMedia, queue]
  );

  useEffect(() => {
    if (!open) return;
    if (activeQueueIndex >= visibleLimit) {
      setVisibleLimit(Math.ceil((activeQueueIndex + 15) / PAGE_STEP) * PAGE_STEP);
    }
  }, [activeQueueIndex, open, visibleLimit]);

  const indexedEntries = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const entries = queue.map((item, queueIndex) => ({ item, queueIndex }));
    if (!q) return entries;
    return entries.filter(
      ({ item }) =>
        item.title.toLowerCase().includes(q) ||
        item.artist.toLowerCase().includes(q) ||
        (item.album || '').toLowerCase().includes(q)
    );
  }, [filterText, queue]);

  const paginated = useMemo(
    () => paginateQueueSlice(indexedEntries, visibleLimit, PAGE_STEP),
    [indexedEntries, visibleLimit]
  );

  const nextQueueIndex = useMemo(() => {
    if (queue.length === 0) return -1;
    if (activeQueueIndex < 0) return 0;
    if (repeat === 'one') return activeQueueIndex;
    if (activeQueueIndex + 1 < queue.length) return activeQueueIndex + 1;
    return repeat === 'all' ? 0 : -1;
  }, [activeQueueIndex, queue.length, repeat]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (!paginated.hasMore) return;
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 220) {
      setVisibleLimit((prev) => Math.min(indexedEntries.length, prev + PAGE_STEP));
    }
  };

  const jumpToCurrent = () => {
    if (activeQueueIndex < 0) return;
    setFilterText('');
    if (activeQueueIndex >= visibleLimit) {
      setVisibleLimit(Math.ceil((activeQueueIndex + 15) / PAGE_STEP) * PAGE_STEP);
    }
    requestAnimationFrame(() => {
      activeItemRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  if (!open) return null;

  const isFiltering = filterText.trim().length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fila de Reprodução móvel"
      className="fixed inset-0 z-50 md:hidden flex items-end bg-black/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-h-[82vh] rounded-t-3xl p-4 pb-safe flex flex-col gap-3 nm-animate-in"
        style={{
          backgroundColor: palette.surfaceElevated,
          borderTop: `1px solid ${palette.borderSubtle}`,
          color: palette.text,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full mx-auto" style={{ backgroundColor: palette.borderSubtle }} />

        <div className="flex items-start justify-between gap-2 pb-2" style={{ borderBottom: `1px solid ${palette.borderSubtle}` }}>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ListMusic className="w-4 h-4 shrink-0" style={{ color: palette.accent }} />
              <h2 className="text-sm font-bold tabular-nums truncate">
                Fila de reprodução ({queue.length})
              </h2>
            </div>
            <p className="text-[11px] truncate mt-0.5 tabular-nums" style={{ color: palette.textSecondary }}>
              {formatQueueSourceLabel(queueSource, queue.length)}
              {activeQueueIndex >= 0 ? ` · ${activeQueueIndex + 1}/${queue.length}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {queue.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => void saveQueueAsPlaylist()}
                  aria-label="Salvar fila atual como playlist"
                  title="Salvar fila atual como playlist"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full cursor-pointer"
                  style={{ color: palette.accent, backgroundColor: palette.accentSoft }}
                >
                  <BookmarkPlus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => clearQueue()}
                  className="min-h-[36px] px-2.5 rounded-full text-xs font-semibold cursor-pointer"
                  style={{ color: '#FB7185' }}
                >
                  Limpar
                </button>
              </>
            )}
            <button
              type="button"
              aria-label="Fechar fila de reprodução"
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full cursor-pointer"
              style={{ color: palette.textSecondary }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 pb-2" style={{ borderBottom: `1px solid ${palette.borderSubtle}` }}>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {queueSlots.map((slot) => {
              const isActive = slot.id === activeQueueSlotId;
              return (
                <div key={slot.id} className="flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => switchQueueSlot(slot.id)}
                    className="min-h-[32px] px-2.5 rounded-full text-[11px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: isActive ? palette.accentSoft : palette.surface,
                      border: `1px solid ${isActive ? palette.accent : palette.borderSubtle}`,
                      color: isActive ? palette.accent : palette.textSecondary,
                    }}
                  >
                    {slot.name}
                  </button>
                  {slot.id !== 'main' && (
                    <button
                      type="button"
                      aria-label={`Excluir fila ${slot.name}`}
                      onClick={() => deleteQueueSlot(slot.id)}
                      className="min-w-[26px] min-h-[32px] flex items-center justify-center cursor-pointer"
                      style={{ color: palette.textMuted }}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => setNewSlotOpen((v) => !v)}
              className="min-h-[32px] px-2.5 rounded-full text-[11px] font-medium flex items-center gap-1 shrink-0 cursor-pointer"
              style={{
                border: `1px solid ${palette.borderSubtle}`,
                color: palette.textSecondary,
              }}
            >
              <Plus className="w-3 h-3" />
              Fila
            </button>
            {queue.length > 2 && (
              <button
                type="button"
                onClick={applyFlowModeToQueue}
                className="ml-auto min-h-[32px] px-2.5 rounded-full text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                style={{
                  backgroundColor: palette.surface,
                  border: `1px solid ${palette.borderSubtle}`,
                  color: palette.accent,
                }}
              >
                <Shuffle className="w-3 h-3" />
                Flow
              </button>
            )}
          </div>
          {newSlotOpen && (
            <form
              className="flex items-center gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newSlotName.trim()) return;
                createQueueSlot(newSlotName.trim(), false);
                setNewSlotName('');
                setNewSlotOpen(false);
              }}
            >
              <input
                type="text"
                value={newSlotName}
                onChange={(e) => setNewSlotName(e.target.value)}
                placeholder="Nome da nova fila (ex: Treino)"
                className="flex-1 h-9 px-3 rounded-full text-xs outline-none"
                style={{
                  backgroundColor: palette.surface,
                  border: `1px solid ${palette.borderSubtle}`,
                  color: palette.text,
                }}
              />
              <button
                type="submit"
                className="h-9 px-3.5 rounded-full text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: palette.accent, color: palette.accentTextOnPrimary }}
              >
                Criar
              </button>
            </form>
          )}
        </div>

        {queue.length > 0 && (
          <div className="flex items-center gap-2">
            {queue.length > 10 && (
              <label className="relative flex-1 min-w-0">
                <Search
                  aria-hidden="true"
                  className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: palette.textMuted }}
                />
                <input
                  type="search"
                  value={filterText}
                  onChange={(e) => {
                    setFilterText(e.target.value);
                    setVisibleLimit(PAGE_STEP);
                  }}
                  placeholder="Filtrar na fila..."
                  className="w-full h-9 pl-8 pr-3 rounded-full text-xs outline-none"
                  style={{
                    backgroundColor: palette.surface,
                    border: `1px solid ${palette.borderSubtle}`,
                    color: palette.text,
                  }}
                />
              </label>
            )}
            {activeQueueIndex >= 0 && (
              <button
                type="button"
                onClick={jumpToCurrent}
                className="h-9 px-3 rounded-full text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                style={{
                  backgroundColor: palette.accentSoft,
                  color: palette.accent,
                }}
              >
                <Crosshair className="w-3.5 h-3.5" />
                Atual
              </button>
            )}
          </div>
        )}

        <div onScroll={handleScroll} className="flex-1 overflow-y-auto flex flex-col gap-1">
          {queue.length === 0 ? (
            <p className="text-xs text-center py-8" style={{ color: palette.textSecondary }}>
              Sua fila de reprodução está vazia.
            </p>
          ) : paginated.items.length === 0 ? (
            <p className="text-xs text-center py-8" style={{ color: palette.textSecondary }}>
              Nenhuma faixa encontrada para &ldquo;{filterText}&rdquo;.
            </p>
          ) : (
            <>
              {paginated.items.map(({ item, queueIndex }) => {
                const active = currentMedia?.id === item.id;
                const isNext = !active && queueIndex === nextQueueIndex;
                const isDropTarget = !isFiltering && dropIdx === queueIndex && dragIdx !== null && dragIdx !== queueIndex;
                return (
                  <div
                    key={item.id}
                    ref={active ? activeItemRef : undefined}
                    draggable={!isFiltering}
                    tabIndex={0}
                    onDragStart={(e) => {
                      if (isFiltering) return;
                      setDragIdx(queueIndex);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      if (isFiltering) return;
                      e.preventDefault();
                      if (dropIdx !== queueIndex) setDropIdx(queueIndex);
                    }}
                    onDrop={(e) => {
                      if (isFiltering) return;
                      e.preventDefault();
                      if (dragIdx !== null && dragIdx !== queueIndex) {
                        reorderQueue(dragIdx, queueIndex);
                      }
                      setDragIdx(null);
                      setDropIdx(null);
                    }}
                    onDragEnd={() => {
                      setDragIdx(null);
                      setDropIdx(null);
                    }}
                    onKeyDown={(e) => {
                      if (!isFiltering && e.altKey && e.key === 'ArrowUp' && queueIndex > 0) {
                        e.preventDefault();
                        reorderQueue(queueIndex, queueIndex - 1);
                      } else if (!isFiltering && e.altKey && e.key === 'ArrowDown' && queueIndex < queue.length - 1) {
                        e.preventDefault();
                        reorderQueue(queueIndex, queueIndex + 1);
                      } else if (e.key === 'Delete' || e.key === 'Backspace') {
                        e.preventDefault();
                        removeFromQueue(item.id);
                      }
                    }}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl outline-none"
                    style={{
                      backgroundColor: active ? palette.accentSoft : 'transparent',
                      borderTop: isDropTarget ? `2px solid ${palette.accent}` : undefined,
                    }}
                  >
                    <GripVertical
                      aria-hidden="true"
                      className={`w-3.5 h-3.5 shrink-0 ${isFiltering ? 'opacity-25' : ''}`}
                      style={{ color: palette.textMuted }}
                    />
                    <button
                      type="button"
                      onClick={() => void playItem(item)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <MediaArtwork
                        src={item.coverUrl}
                        alt={item.title}
                        kind="music"
                        iconSize={16}
                        className="w-10 h-10 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p
                            className="text-sm font-semibold truncate"
                            style={{ color: active ? palette.accent : palette.text }}
                          >
                            {item.title}
                          </p>
                          {active && (
                            <span
                              className="shrink-0 text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded"
                              style={{ backgroundColor: palette.accent, color: palette.accentTextOnPrimary }}
                            >
                              Tocando
                            </span>
                          )}
                          {isNext && (
                            <span
                              className="shrink-0 text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded border"
                              style={{ borderColor: palette.borderSubtle, color: palette.textSecondary }}
                            >
                              Próxima
                            </span>
                          )}
                        </div>
                        <p className="text-xs truncate tabular-nums" style={{ color: palette.textSecondary }}>
                          #{queueIndex + 1} · {item.artist} · {formatDuration(item.durationSec)}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Subir ${item.title} na fila`}
                        disabled={queueIndex === 0}
                        onClick={() => reorderQueue(queueIndex, queueIndex - 1)}
                        className="min-w-[34px] min-h-[40px] flex items-center justify-center disabled:opacity-25 cursor-pointer"
                        style={{ color: palette.textSecondary }}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Descer ${item.title} na fila`}
                        disabled={queueIndex === queue.length - 1}
                        onClick={() => reorderQueue(queueIndex, queueIndex + 1)}
                        className="min-w-[34px] min-h-[40px] flex items-center justify-center disabled:opacity-25 cursor-pointer"
                        style={{ color: palette.textSecondary }}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remover ${item.title} da fila`}
                        onClick={() => removeFromQueue(item.id)}
                        className="min-w-[36px] min-h-[40px] flex items-center justify-center cursor-pointer"
                        style={{ color: '#FB7185' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {paginated.hasMore ? (
                <div className="py-3 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(paginated.nextLimit)}
                    className="min-h-[40px] px-4 rounded-full text-xs font-semibold cursor-pointer tabular-nums"
                    style={{
                      backgroundColor: palette.surface,
                      border: `1px solid ${palette.borderSubtle}`,
                      color: palette.text,
                    }}
                  >
                    Carregar mais (+{Math.min(PAGE_STEP, paginated.remaining)} de {paginated.remaining})
                  </button>
                </div>
              ) : (
                <p className="py-3 text-center text-[11px] tabular-nums" style={{ color: palette.textMuted }}>
                  Fim da fila · {indexedEntries.length} {indexedEntries.length === 1 ? 'faixa' : 'faixas'}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
