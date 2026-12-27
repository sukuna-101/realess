import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Crosshair,
  GripVertical,
  ListMusic,
  Play,
  Plus,
  Search,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { formatDuration } from '../utils/classifier';
import { formatQueueSourceLabel, paginateQueueSlice } from '../utils/queueManager';
import { MediaArtwork } from './NeutralCover';

interface QueueDrawerProps {
  open: boolean;
  onClose: () => void;
}

const PAGE_STEP = 40;

export const QueueDrawer: React.FC<QueueDrawerProps> = ({ open, onClose }) => {
  const {
    queue,
    queueSource,
    currentMedia,
    repeat,
    playItem,
    removeFromQueue,
    clearQueue,
    reorderQueue,
    queueSlots,
    activeQueueSlotId,
    createQueueSlot,
    switchQueueSlot,
    deleteQueueSlot,
    applyFlowModeToQueue,
    saveQueueAsPlaylist,
    setActiveSection,
    openAddContentModal,
  } = useNexus();
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dropIdx, setDropIdx] = useState<number | null>(null);
  const [filterText, setFilterText] = useState('');
  const [newSlotOpen, setNewSlotOpen] = useState(false);
  const [newSlotName, setNewSlotName] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_STEP);
  const listRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  // Pre-expand pagination window if the active track sits past PAGE_STEP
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
      aria-label="Fila de Reprodução"
      className="fixed inset-0 z-50 hidden md:flex items-stretch justify-end bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-sm max-h-[82vh] md:max-h-none md:h-full rounded-t-2xl md:rounded-none border-t md:border-t-0 md:border-l p-4 pb-safe flex flex-col gap-3 nm-animate-in"
        style={{
          backgroundColor: 'var(--nm-surface)',
          borderColor: 'var(--nm-border)',
          boxShadow: 'var(--nm-shadow)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden w-10 h-1 rounded-full mx-auto mb-1" style={{ backgroundColor: 'var(--nm-border)' }} />

        <div className="flex items-start justify-between gap-2 pb-2.5 border-b" style={{ borderColor: 'var(--nm-border-subtle)' }}>
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <ListMusic className="w-4 h-4 shrink-0" style={{ color: 'var(--nm-accent-bright)' }} />
              <h2 className="text-sm font-semibold truncate" style={{ color: 'var(--nm-text)' }}>
                Fila de Reprodução ({queue.length})
              </h2>
            </div>
            <p className="text-[11px] truncate mt-0.5 tabular-nums" style={{ color: 'var(--nm-text-secondary)' }}>
              {formatQueueSourceLabel(queueSource, queue.length)}
              {activeQueueIndex >= 0 ? ` · ${activeQueueIndex + 1}/${queue.length}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {queue.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => void saveQueueAsPlaylist()}
                  title="Salvar fila atual como playlist"
                  aria-label="Salvar fila atual como playlist"
                  className="min-w-[32px] min-h-[32px] px-2 rounded-lg border text-[11px] font-medium flex items-center gap-1 hover:opacity-85 cursor-pointer"
                  style={{
                    borderColor: 'var(--nm-border-subtle)',
                    backgroundColor: 'var(--nm-surface-muted)',
                    color: 'var(--nm-text)',
                  }}
                >
                  <BookmarkPlus className="w-3.5 h-3.5" style={{ color: 'var(--nm-accent-bright)' }} />
                  <span className="hidden lg:inline">Salvar</span>
                </button>
                <button
                  type="button"
                  onClick={clearQueue}
                  className="px-2 py-1 rounded-lg border text-[11px] font-medium hover:opacity-85 cursor-pointer"
                  style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-error)' }}
                >
                  Limpar
                </button>
              </>
            )}
            <button
              type="button"
              aria-label="Fechar fila"
              onClick={onClose}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:opacity-80 cursor-pointer"
              style={{ color: 'var(--nm-text-secondary)', backgroundColor: 'var(--nm-surface-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Multi-Queue switcher & non-destructive Flow Mode */}
        <div className="flex flex-col gap-1.5 pb-2 border-b" style={{ borderColor: 'var(--nm-border-subtle)' }}>
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {queueSlots.map((slot) => {
              const isActive = slot.id === activeQueueSlotId;
              return (
                <div key={slot.id} className="flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => switchQueueSlot(slot.id)}
                    className="px-2 py-1 rounded-md border text-[10.5px] font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isActive ? 'var(--nm-accent-soft)' : 'var(--nm-surface-muted)',
                      borderColor: isActive ? 'var(--nm-accent)' : 'var(--nm-border-subtle)',
                      color: isActive ? 'var(--nm-accent-bright)' : 'var(--nm-text-secondary)',
                    }}
                  >
                    {slot.name}
                  </button>
                  {slot.id !== 'main' && (
                    <button
                      type="button"
                      aria-label={`Excluir fila ${slot.name}`}
                      onClick={() => deleteQueueSlot(slot.id)}
                      className="ml-0.5 p-0.5 rounded hover:opacity-80 cursor-pointer"
                      style={{ color: 'var(--nm-text-muted)' }}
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
              className="px-1.5 py-1 rounded-md border text-[10.5px] flex items-center gap-0.5 shrink-0 cursor-pointer hover:opacity-85"
              style={{
                borderColor: 'var(--nm-border-subtle)',
                color: 'var(--nm-text-secondary)',
              }}
              title="Criar fila independente"
            >
              <Plus className="w-3 h-3" />
              Fila
            </button>
            {queue.length > 2 && (
              <button
                type="button"
                onClick={applyFlowModeToQueue}
                className="ml-auto px-2 py-1 rounded-md border text-[10.5px] font-medium flex items-center gap-1 shrink-0 cursor-pointer hover:opacity-85"
                style={{
                  borderColor: 'var(--nm-border-subtle)',
                  backgroundColor: 'var(--nm-surface-muted)',
                  color: 'var(--nm-accent-bright)',
                }}
                title="Reorganizar a fila atual com Flow Mode sem alterar a playlist original"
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
                className="flex-1 h-7 px-2 rounded-md border text-[11px] outline-none"
                style={{
                  backgroundColor: 'var(--nm-surface-muted)',
                  borderColor: 'var(--nm-border-subtle)',
                  color: 'var(--nm-text)',
                }}
              />
              <button
                type="submit"
                className="h-7 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--nm-accent)', color: 'var(--nm-accent-btn-text)' }}
              >
                Criar
              </button>
            </form>
          )}
        </div>

        {queue.length > 0 && (
          <div className="flex items-center gap-1.5">
            {queue.length > 10 && (
              <label className="relative flex-1 min-w-0">
                <Search
                  aria-hidden="true"
                  className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--nm-text-muted)' }}
                />
                <input
                  type="search"
                  value={filterText}
                  onChange={(e) => {
                    setFilterText(e.target.value);
                    setVisibleLimit(PAGE_STEP);
                  }}
                  placeholder="Filtrar na fila..."
                  className="w-full h-8 pl-8 pr-2.5 rounded-lg border text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--nm-surface-muted)',
                    borderColor: 'var(--nm-border-subtle)',
                    color: 'var(--nm-text)',
                  }}
                />
              </label>
            )}
            {activeQueueIndex >= 0 && (
              <button
                type="button"
                onClick={jumpToCurrent}
                title="Ir para a faixa atual"
                className="h-8 px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 shrink-0 cursor-pointer hover:opacity-85"
                style={{
                  borderColor: 'var(--nm-border-subtle)',
                  color: 'var(--nm-accent-bright)',
                  backgroundColor: 'var(--nm-accent-soft)',
                }}
              >
                <Crosshair className="w-3.5 h-3.5" />
                Atual
              </button>
            )}
          </div>
        )}

        <p className="text-[10.5px]" style={{ color: 'var(--nm-text-muted)' }}>
          {isFiltering
            ? `Exibindo ${indexedEntries.length} correspondência(s) na fila completa.`
            : 'Arraste os itens ou use Alt + Seta ↑/↓ (e Delete para remover).'}
        </p>

        <div
          ref={listRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto divide-y pr-0.5"
          style={{ borderColor: 'var(--nm-border-subtle)' }}
        >
          {queue.length === 0 ? (
            <div className="py-10 px-4 text-center flex flex-col items-center gap-3">
              <div
                className="w-11 h-11 rounded-full border flex items-center justify-center"
                style={{ backgroundColor: 'var(--nm-surface-muted)', borderColor: 'var(--nm-border-subtle)' }}
              >
                <ListMusic className="w-5 h-5" style={{ color: 'var(--nm-text-secondary)' }} />
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--nm-text-secondary)' }}>
                Sua fila está vazia no momento. Escolha uma faixa da biblioteca ou adicione arquivos do seu dispositivo.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openAddContentModal('files');
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--nm-accent)', color: 'var(--nm-accent-btn-text)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar conteúdo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setActiveSection('musicas');
                  }}
                  className="px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                  style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-text)' }}
                >
                  Explorar Músicas
                </button>
              </div>
            </div>
          ) : paginated.items.length === 0 ? (
            <p className="py-8 text-center text-xs" style={{ color: 'var(--nm-text-secondary)' }}>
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
                    className="py-2.5 flex items-center justify-between gap-2 text-xs rounded-lg px-1.5 outline-none focus-visible:ring-1"
                    style={{
                      backgroundColor: active ? 'var(--nm-accent-soft)' : 'transparent',
                      borderTop: isDropTarget ? '2px solid var(--nm-accent-bright)' : undefined,
                    }}
                  >
                    <GripVertical
                      aria-hidden="true"
                      className={`w-3.5 h-3.5 shrink-0 ${isFiltering ? 'opacity-25' : 'cursor-grab'}`}
                      style={{ color: 'var(--nm-text-muted)' }}
                    />
                    <button
                      type="button"
                      onClick={() => void playItem(item)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div
                        className="w-9 h-9 rounded-md overflow-hidden shrink-0 border"
                        style={{ borderColor: 'var(--nm-border-subtle)' }}
                      >
                        <MediaArtwork
                          src={item.coverUrl}
                          alt={item.title}
                          kind={item.category}
                          className="w-full h-full object-cover"
                          iconSize={16}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p
                            className="font-semibold truncate"
                            style={{ color: active ? 'var(--nm-accent-bright)' : 'var(--nm-text)' }}
                          >
                            {item.title}
                          </p>
                          {active && (
                            <span
                              className="shrink-0 text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded"
                              style={{ backgroundColor: 'var(--nm-accent)', color: 'var(--nm-accent-btn-text)' }}
                            >
                              Tocando
                            </span>
                          )}
                          {isNext && (
                            <span
                              className="shrink-0 text-[9.5px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded border"
                              style={{ borderColor: 'var(--nm-border)', color: 'var(--nm-text-secondary)' }}
                            >
                              Próxima
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] truncate tabular-nums" style={{ color: 'var(--nm-text-secondary)' }}>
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
                        className="p-1.5 rounded hover:opacity-80 disabled:opacity-30 cursor-pointer"
                        style={{ color: 'var(--nm-text-secondary)' }}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Descer ${item.title} na fila`}
                        disabled={queueIndex === queue.length - 1}
                        onClick={() => reorderQueue(queueIndex, queueIndex + 1)}
                        className="p-1.5 rounded hover:opacity-80 disabled:opacity-30 cursor-pointer"
                        style={{ color: 'var(--nm-text-secondary)' }}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Tocar ${item.title}`}
                        onClick={() => void playItem(item)}
                        className="p-1.5 rounded hover:opacity-80 cursor-pointer"
                        style={{ color: active ? 'var(--nm-accent-bright)' : 'var(--nm-text-secondary)' }}
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remover ${item.title} da fila`}
                        onClick={() => removeFromQueue(item.id)}
                        className="p-1.5 rounded hover:opacity-80 cursor-pointer"
                        style={{ color: 'var(--nm-error)' }}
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
                    className="px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer hover:opacity-85 tabular-nums"
                    style={{
                      borderColor: 'var(--nm-border)',
                      backgroundColor: 'var(--nm-surface-muted)',
                      color: 'var(--nm-text)',
                    }}
                  >
                    Carregar mais (+{Math.min(PAGE_STEP, paginated.remaining)} de {paginated.remaining} restantes)
                  </button>
                </div>
              ) : (
                <p className="py-3 text-center text-[11px] tabular-nums" style={{ color: 'var(--nm-text-muted)' }}>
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
