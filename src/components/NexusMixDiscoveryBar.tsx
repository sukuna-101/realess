import React, { useMemo, useState } from 'react';
import { Compass, Disc3, ImageOff, Play, Plus, Sparkles, Tag } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { buildLocalDiscoveryDigest } from '../utils/discoveryEngine';
import { evaluateSmartPlaylist, SMART_MIX_PRESETS, SmartMixPreset } from '../utils/smartPlaylists';

/**
 * Compact, local-first NEXUS MIX & NEXUS DISCOVERY hub.
 * Zero network calls, zero synthetic data — strictly derived from the user's real library.
 */
export const NexusMixDiscoveryBar: React.FC = () => {
  const { library, settings, playItem, createPlaylist, pushToast } = useNexus();
  const [expanded, setExpanded] = useState(false);

  const discovery = useMemo(() => {
    if (settings.discoveryEnabled === false) return null;
    return buildLocalDiscoveryDigest(library, { forgottenDays: 14, recentDays: 30, maxPerBucket: 12 });
  }, [library, settings.discoveryEnabled]);

  const presetMatches = useMemo(() => {
    return SMART_MIX_PRESETS.map((preset) => ({
      preset,
      tracks: evaluateSmartPlaylist(preset.rules, library),
    }));
  }, [library]);

  const handlePlayMix = (preset: SmartMixPreset, tracks: typeof library) => {
    if (tracks.length === 0) {
      pushToast(`Nenhuma faixa corresponde ao mix "${preset.name}".`, 'info');
      return;
    }
    void playItem(tracks[0], tracks, false, { source: { kind: 'custom', id: preset.id, label: preset.name } });
    pushToast(`Tocando mix "${preset.name}" (${tracks.length} faixas).`, 'success');
  };

  const handleSaveSmartMix = async (preset: SmartMixPreset) => {
    const matched = evaluateSmartPlaylist(preset.rules, library);
    await createPlaylist(preset.name, preset.description, preset.rules);
    pushToast(`Mix inteligente "${preset.name}" salvo (${matched.length} faixas).`, 'success');
  };

  if (library.filter((m) => m.category === 'music' && !m.hidden).length === 0) {
    return null;
  }

  return (
    <section
      aria-label="NEXUS MIX e Descoberta Local"
      className="rounded-xl border p-3.5 flex flex-col gap-3"
      style={{
        backgroundColor: 'var(--nm-surface)',
        borderColor: 'var(--nm-border-subtle)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--nm-accent-bright)' }} />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold truncate" style={{ color: 'var(--nm-text)' }}>
              NEXUS MIX & Descoberta Local
            </h3>
            <p className="text-[10.5px] truncate" style={{ color: 'var(--nm-text-muted)' }}>
              Playlists inteligentes e insights 100% offline baseados na sua biblioteca real
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="px-2.5 py-1 rounded-md border text-[11px] font-medium shrink-0 cursor-pointer hover:opacity-85"
          style={{
            borderColor: 'var(--nm-border-subtle)',
            backgroundColor: 'var(--nm-surface-muted)',
            color: 'var(--nm-text)',
          }}
        >
          {expanded ? 'Recolher' : 'Ver todos'}
        </button>
      </div>

      {discovery && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
          <button
            type="button"
            onClick={() => {
              if (discovery.forgottenTracks.length > 0) {
                void playItem(discovery.forgottenTracks[0], discovery.forgottenTracks, false, {
                  source: { kind: 'custom', id: 'disc-forgotten', label: 'Esquecidas' },
                });
              }
            }}
            className="rounded-lg border p-2 text-left cursor-pointer hover:opacity-90 disabled:opacity-50"
            disabled={discovery.forgottenTracks.length === 0}
            style={{ borderColor: 'var(--nm-border-subtle)', backgroundColor: 'var(--nm-surface-muted)' }}
          >
            <div className="flex items-center gap-1" style={{ color: 'var(--nm-accent-bright)' }}>
              <Compass className="w-3.5 h-3.5" />
              <span className="font-semibold tabular-nums">{discovery.forgottenTracks.length}</span>
            </div>
            <p className="text-[10.5px] mt-0.5 truncate" style={{ color: 'var(--nm-text-secondary)' }}>
              Esquecidas (14d+)
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              if (discovery.neverPlayedTracks.length > 0) {
                void playItem(discovery.neverPlayedTracks[0], discovery.neverPlayedTracks, false, {
                  source: { kind: 'custom', id: 'disc-unplayed', label: 'Nunca ouvidas' },
                });
              }
            }}
            className="rounded-lg border p-2 text-left cursor-pointer hover:opacity-90 disabled:opacity-50"
            disabled={discovery.neverPlayedTracks.length === 0}
            style={{ borderColor: 'var(--nm-border-subtle)', backgroundColor: 'var(--nm-surface-muted)' }}
          >
            <div className="flex items-center gap-1" style={{ color: 'var(--nm-accent-bright)' }}>
              <Disc3 className="w-3.5 h-3.5" />
              <span className="font-semibold tabular-nums">{discovery.neverPlayedTracks.length}</span>
            </div>
            <p className="text-[10.5px] mt-0.5 truncate" style={{ color: 'var(--nm-text-secondary)' }}>
              Nunca ouvidas
            </p>
          </button>

          <div
            className="rounded-lg border p-2 text-left"
            style={{ borderColor: 'var(--nm-border-subtle)', backgroundColor: 'var(--nm-surface-muted)' }}
          >
            <div className="flex items-center gap-1" style={{ color: 'var(--nm-text)' }}>
              <ImageOff className="w-3.5 h-3.5" style={{ color: 'var(--nm-text-secondary)' }} />
              <span className="font-semibold tabular-nums">{discovery.missingCoverTracks.length}</span>
            </div>
            <p className="text-[10.5px] mt-0.5 truncate" style={{ color: 'var(--nm-text-secondary)' }}>
              Sem capa
            </p>
          </div>

          <div
            className="rounded-lg border p-2 text-left"
            style={{ borderColor: 'var(--nm-border-subtle)', backgroundColor: 'var(--nm-surface-muted)' }}
          >
            <div className="flex items-center gap-1" style={{ color: 'var(--nm-text)' }}>
              <Tag className="w-3.5 h-3.5" style={{ color: 'var(--nm-text-secondary)' }} />
              <span className="font-semibold tabular-nums">{discovery.incompleteMetadataTracks.length}</span>
            </div>
            <p className="text-[10.5px] mt-0.5 truncate" style={{ color: 'var(--nm-text-secondary)' }}>
              Metadados incomp.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {(expanded ? presetMatches : presetMatches.slice(0, 4)).map(({ preset, tracks }) => (
          <div
            key={preset.id}
            className="rounded-lg border p-2.5 flex flex-col justify-between gap-2"
            style={{
              borderColor: 'var(--nm-border-subtle)',
              backgroundColor: 'var(--nm-surface-muted)',
            }}
          >
            <div className="min-w-0">
              <p className="text-[11.5px] font-semibold truncate" style={{ color: 'var(--nm-text)' }}>
                {preset.name}
              </p>
              <p className="text-[10px] leading-snug mt-0.5 line-clamp-2" style={{ color: 'var(--nm-text-muted)' }}>
                {preset.description}
              </p>
            </div>
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] tabular-nums" style={{ color: 'var(--nm-text-secondary)' }}>
                {tracks.length} {tracks.length === 1 ? 'faixa' : 'faixas'}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Salvar como playlist inteligente"
                  onClick={() => void handleSaveSmartMix(preset)}
                  className="p-1.5 rounded border cursor-pointer hover:opacity-85"
                  style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-text-secondary)' }}
                >
                  <Plus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  disabled={tracks.length === 0}
                  title={`Tocar ${preset.name}`}
                  onClick={() => handlePlayMix(preset, tracks)}
                  className="p-1.5 rounded cursor-pointer disabled:opacity-40"
                  style={{ backgroundColor: 'var(--nm-accent)', color: 'var(--nm-accent-btn-text)' }}
                >
                  <Play className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
