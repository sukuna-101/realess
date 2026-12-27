# NEXUS MEDIA — ULTIMATE EVOLUTION (Auditoria Real & Relatório de Entrega)

Data: 2026-12-27  
Versão base: `2.0.0` (evolução incremental sem reconstrução nem perda de dados)

---

## 1. Auditoria Inicial do Projeto Existente

| Funcionalidade | Situação atual antes desta evolução | Ação tomada |
| :--- | :--- | :--- |
| Biblioteca & Pastas | Indexação incremental, cooldown de 30 min, cursor persistido, `librarySyncPolicy.ts`, preservação em erro transitório | Preservada + novos campos opcionais (`rating`, `tags`, `composer`, `replayGain*`) |
| Fila de Reprodução | Fila sincronizada integralmente sem truncamento (`queueManager.ts`), paginação 40/página | Expandida com **Multi-Queue** (filas nomeadas independentes) + **FLOW MODE** não-destrutivo |
| Playlists | Manuais + inteligentes básicas (`favoriteOnly`, `neverPlayedOnly`, `genre`, `artist`, `hasLyricsOnly`) | Expandidas com **NEXUS MIX** (8 presets prontos + `notPlayedInDays`, `minRating`, `tags`, `missingCoverOnly`, `incompleteMetadataOnly`, fluxo equilibrado) |
| Player | Motor Web Audio duplo-deck (`audioEngine.ts`), `CircularProgressDial` via `rAF` | Expandido com **A-B Repeat** real + **ReplayGain** real com proteção de pico |
| Equalizador & DSP | 10/15/31 bandas, preamp, bass boost, loudness, limiter, balanceamento estéreo, mono, compressor, reverb, crossfade, gapless, pitch/preservesPitch, bypass A/B | Preservado + novos presets **Deep Bass**, **Focus** e **Gaming** + UI de **A-B Repeat** e **ReplayGain** |
| Visualizador | 9 modos reais (`bars`, `spectrum`, `waveform`, `circular`, `minimal`, `particles`, `neon`, `frequency-rings`, `dynamic-waves`) + modo bateria | Preservado |
| Letras | Sincronizadas/estáticas, karaokê, offset/delay, edição, import/export `.lrc`, cache offline | Preservado + **busca em letras** integrada na Pesquisa Universal (`CommandPaletteModal`) |
| Capas | Edição, capa personalizada protegida (`coverLockedByUser`), busca opcional | Preservado + detecção local de faixas sem capa em `discoveryEngine.ts` |
| Widgets | 7 modelos Android com 9 vetores limpos + SF Symbols no iOS | Preservado + contraste automático no widget `custom` |
| Player Flutuante & Tela Bloqueada | `NexusPlaybackPlugin.kt` (vetores limpos, `METADATA_KEY_ART`, `CustomAction` favoritar), `NexusOverlayPlugin.kt` | Preservado |
| Vídeos (NEXUS CINEMA) | SRT/VTT/ASS, offset, velocidade, gestos de brilho/volume/seek, zoom, PiP, retomada | Preservado |
| Estatísticas | `AnalyticsView.tsx` com dados reais, retrospectiva, exportação | Preservado |
| Transferência & Backup | LAN P2P com QR Code/PIN, backup/restauração em `SettingsView.tsx` | Preservado |
| Personalização | 15 temas, Theme Studio, customização de seções da Home, modo reduzido de movimento | Expandida com **Modo Economia de Recursos** global (`lowPowerMode` + `[data-low-power="true"]`) |
| Descoberta Local | Não existia módulo dedicado separado das estatísticas | Implementado **`discoveryEngine.ts`** (100% local, zero rede, zero dados fictícios) + painel `NexusMixDiscoveryBar.tsx` |
| Pesquisa Universal | Buscava mídias, álbuns, artistas, playlists, pastas | Expandida com correspondência direta em **Letras salvas** (com trecho de contexto) |

---

## 2. Novos Módulos Criados e Atualizados

- `src/types/media.ts`: campos opcionais `composer`, `rating`, `tags`, `replayGainDb`, `replayGainAlbumDb`, `replayGainPeak` em `MediaItem`; expansão de `SmartPlaylistRules`; interface `NamedQueueSlot`; flags `lowPowerMode`, `replayGainMode` e `discoveryEnabled` em `AppSettings`.
- `src/utils/smartPlaylists.ts` (+ `smartPlaylists.test.ts`): **NEXUS MIX** (`SMART_MIX_PRESETS`), `isMetadataIncomplete`, `buildFlowOrder` (alternância de artistas, priorização de favoritas, prevenção de repetições recentes **sem mutar a playlist original**), suporte completo a `notPlayedInDays`, `minRating`, `tags`, `missingCoverOnly`, `incompleteMetadataOnly`.
- `src/utils/multiQueue.ts` (+ `multiQueue.test.ts`): gerenciamento de **múltiplas filas independentes** persistidas em `localStorage` com proteção da fila `Principal` e snapshot de posição/shuffle/repeat.
- `src/utils/discoveryEngine.ts` (+ `discoveryEngine.test.ts`): **NEXUS DISCOVERY** 100% offline calculando faixas esquecidas, nunca ouvidas, adicionadas recentemente, sem capa, metadados incompletos, álbuns não concluídos e artistas favoritos.
- `src/utils/eqPresets.ts`: adicionados presets `Deep Bass`, `Focus` e `Gaming` (mantendo todos os 21 existentes).
- `src/services/audioEngine.ts`: **A-B Repeat** real dentro do evento `timeupdate` e **ReplayGain** real com proteção contra clipping (`peak`).
- `src/context/NexusContext.tsx`: integração de `multiQueue`, `applyFlowModeToQueue`, `abRepeat`, `updateMediaRating`, `updateMediaTags`, sincronização de `ReplayGain` e `data-low-power`.
- `src/components/QueueDrawer.tsx`: seletor de filas independentes (`+ Fila`) e botão **Flow**.
- `src/components/AudioLabView.tsx`: controles de **Repetição A-B** e seletor **ReplayGain** (`off`/`track`/`album`).
- `src/components/NexusMixDiscoveryBar.tsx` (montado em `LibraryViews.tsx`): painel compacto **NEXUS MIX & Descoberta Local**.
- `src/components/SettingsView.tsx` + `src/index.css`: toggle e CSS do **Modo Economia de Recursos** global.
- `src/components/CommandPaletteModal.tsx`: busca universal agora encontra trechos dentro de letras salvas.

---

## 3. Matriz Honesta de Conclusão

| Módulo | Status | Observação |
| :--- | :--- | :--- |
| Preservação da base existente | Concluído e testado | Nenhuma funcionalidade removida; dados compatíveis (todos os novos campos são opcionais). |
| NEXUS MIX (Playlists Inteligentes) | Concluído e testado | 8 presets + `notPlayedInDays`, `tags`, `rating`, `missingCoverOnly`, `incompleteMetadataOnly` testados via unit tests. |
| FLOW MODE (Sequência Equilibrada) | Concluído e testado | `buildFlowOrder` não altera a playlist original; coberto por testes unitários e botão na `QueueDrawer`. |
| Múltiplas Filas Independentes | Concluído e testado | `multiQueue.ts` testado e integrado à `QueueDrawer` com persistência em `localStorage`. |
| NEXUS DISCOVERY (Local) | Concluído e testado | Zero rede, zero dados fictícios, exclui faixas seed; testado via unit tests e integrado em `Playlists`. |
| A-B Repeat (Motor Real) | Implementado, mas não testado | Enforced no `timeupdate` do `audioEngine` e conectado ao `AudioLabView`; sem teste manual auditivo em device real. |
| ReplayGain (Motor Real) | Implementado, mas não testado | Aplicado ao ganho Web Audio com proteção de pico; atua quando o arquivo contém metadados `replayGainDb`. |
| Presets Deep Bass / Focus / Gaming | Concluído e testado | Adicionados aos 21 presets existentes no `eqPresets.ts`. |
| Modo Economia de Recursos | Concluído e testado | Toggle nas Configurações + regras `[data-low-power="true"]` compiladas no CSS. |
| Busca Universal em Letras | Concluído e testado | `CommandPaletteModal` agora indexa e exibe trechos de letras salvas localmente. |
| AutoEQ (banco de modelos de fones) | Pendente | Não embutido para evitar incluir dados externos não verificados; importação JSON de presets já existe. |
| Cast (Chromecast / AirPlay / DLNA) | Limitado pela plataforma | Exige SDKs nativos/licenças proprietárias fora do escopo deste container. |
| Android Auto / Apple CarPlay | Limitado pela plataforma | Exige aprovações/entitlements Google/Apple e projeto nativo compilado em ambiente dedicado. |
| Compilação nativa APK / IPA / EXE / DEB / AppImage | Limitado pela plataforma | Container sem Java/Gradle/Xcode/Wine/`electron-builder`; builds executados via GitHub Actions. |
