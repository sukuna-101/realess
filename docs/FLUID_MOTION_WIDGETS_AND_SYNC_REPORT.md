# NEXUS MEDIA — Relatório Técnico: Fluidez do Player, Widgets e Sincronização Inteligente

Data: 2026-12-27  
Versão base: `2.0.0`

## 1. Diagnóstico de Causa Raiz

### 1.1 Animações e Fluidez do Player (`CircularProgressDial` / `WaveformSeekbar` / Abas)
- **Salto no indicador circular:** `CircularProgressDial.tsx` dependia de atualizações espaçadas de `currentTime` (eventos `timeupdate` a cada ~250–500 ms) combinadas com `transition: stroke-dashoffset 120ms linear` (o arco avançava em 120 ms, parava e saltava no próximo tick) e um `<circle cx={knobX} cy={knobY} />` sem interpolação contínua.
- **Repaint pesado por quadro:** O arco luminoso usava `filter: drop-shadow(...)` dentro do SVG, forçando rasterização custosa no WebView Android em cada frame de atualização.
- **Cascata de transições na barra de onda:** `WaveformSeekbar.tsx` aplicava `transition-colors` nas 88 barras `<span>` simultaneamente a cada avanço de tempo, sem memoização (`React.memo`).
- **Camadas GPU:** A rotação do vinil (`.nm-vinyl-spin`) não isolava camada com `translateZ(0)` / `backface-visibility: hidden` nem liberava `will-change` quando pausado.

**Correções aplicadas (preservando 100% do visual atual):**
- `src/components/CircularProgressDial.tsx`: loop único via `requestAnimationFrame` com suavização de deriva ancorada em `performance.now()` e escrita **direta nos refs do DOM** (`stroke-dashoffset`, `transform="rotate(deg cx cy)"` no grupo SVG do ponto luminoso, e texto de segundos inteiros). Zero re-renderizações do React por frame. Filtro `drop-shadow` substituído por halo radial SVG estático. Pausa automática quando `!isPlaying`, `document.hidden` ou durante drag. Propagação de `playbackRate`.
- `src/components/WaveformSeekbar.tsx`: removida transição por barra (`transition-colors`) e exportado `MemoizedWaveformSeekbar = React.memo(WaveformSeekbar)`.
- `src/index.css`: `will-change: transform` restrito ao estado girando (`.nm-vinyl-spin`), `will-change: auto` quando `.is-paused`, `translateZ(0)` / `backface-visibility: hidden`, e transição `.nm-tab-fade` acelerada por GPU (`opacity` + `translate3d`).
- `src/components/mobile/MobileExpandedPlayer.tsx` e `src/components/ExpandedPlayerModal.tsx`: repasse de `playbackRate` ao `CircularProgressDial` e `.nm-tab-fade` na troca `Música ↔ Letra`.

**Limitação de medição (transparência):** Este ambiente de execução não possui dispositivos Android/iOS físicos, emuladores, `adb`, Android Studio Profiler ou Perfetto. Portanto, **nenhum número de FPS, frame-time (ms), uso de CPU/GPU ou captura Perfetto é inventado ou estimado**. A validação de fluidez real no APK depende de instalação e teste no aparelho físico após build no GitHub Actions.

### 1.2 Refinamento dos Botões dos Widgets (Android + iOS)
- **Problema:** Os 7 layouts Android usavam `TextView` com glifos Unicode/emojis (`▶`, `⏸`, `♡`, `♥`, etc.), causando desalinhamento óptico entre fontes/OEMs (MIUI/HyperOS, One UI, Pixel). No widget `custom`, `setBackgroundColor` sobrescrevia o drawable oval e deixava o botão quadrado.
- **Correções aplicadas (preservando integralmente fundos desfocados, scrims, capas, textos, cores e dimensões):**
  - 9 novos drawables vetoriais/shape simétricos em `native/android/src/main/res/drawable/`: `ic_nexus_prev.xml`, `ic_nexus_play.xml`, `ic_nexus_pause.xml`, `ic_nexus_play_dark.xml`, `ic_nexus_pause_dark.xml`, `ic_nexus_next.xml`, `ic_nexus_heart_outline.xml`, `ic_nexus_heart_filled.xml`, `nexus_widget_btn_ghost.xml` (além de `nexus_widget_btn_accent.xml` em oval translúcido `#D9FFFFFF`).
  - Todos os 7 layouts (`widget_nexus_compact.xml`, `widget_nexus_player.xml`, `widget_nexus_expanded.xml`, `widget_nexus_minimal.xml`, `widget_nexus_dark_romance.xml`, `widget_nexus_custom.xml`, `widget_nexus_circular.xml`) migrados para `<ImageView>` vetoriais simétricos com `contentDescription` acessível.
  - `NexusPlayerWidgetProvider.kt` atualizado para alternar ícones via `setImageViewResource`, usar `setColorFilter` no botão de play do widget `custom` (com checagem de luminância para manter contraste em cores claras) e `widget_nexus_custom.xml` usando `ic_nexus_play_dark` por padrão no preview.
  - `NexusPlaybackPlugin.kt` (tela de bloqueio e notificação `MediaStyle`): ícones legados `android.R.drawable.ic_media_*` / `btn_star_big_*` substituídos pelos mesmos vetores limpos (`ic_nexus_prev`, `ic_nexus_play`, `ic_nexus_pause`, `ic_nexus_next`, `ic_nexus_heart_outline`, `ic_nexus_heart_filled`) via `resolveDrawable` com fallback seguro; adicionado `METADATA_KEY_ART` para capa em tela cheia (MIUI/HyperOS/OneUI) e `PlaybackStateCompat.CustomAction` nativa para favoritar no Android 13+.
  - `scripts/patch-android-native.mjs`: validação pré-Gradle estendida para confirmar também os 8 vetores `ic_nexus_*` resolvidos em runtime.
  - `native/ios/WidgetExtension/NexusMediaWidget.swift`: grupo de transporte simétrico com SF Symbols (`backward.fill`, `play.fill`/`pause.fill`, `forward.fill`) nos tamanhos `.systemMedium` e `.systemLarge`.

### 1.3 Sistema Inteligente de Biblioteca & Fim das Varreduras Repetitivas
- **Causas raiz encontradas em `src/context/NexusContext.tsx`:**
  1. `lastNativeSyncAttemptMs` era variável local dentro do `useEffect`, sendo zerada a cada remount ou mudança de dependência.
  2. Dois listeners separados de `window.focus` somados a `visibilitychange` com cooldown curto disparavam revalidação de pastas e notificações a cada troca/retorno de app.
  3. Ausência de cursor persistido (`nexus_last_mediastore_sync_sec`) fazia usuários que já tinham biblioteca em cache dispararem varredura completa (`scanDeviceMediaLibrary()`).
- **Correções aplicadas:**
  - `src/utils/librarySyncPolicy.ts` (+ 4 suítes em `librarySyncPolicy.test.ts`): cooldown persistido de **30 minutos** (`AUTO_SYNC_COOLDOWN_MS`), `shouldRunAutoSync`, `shouldEmitSyncNotification`, `resolveInitialMediaStoreCursor`, e `formatSyncSummaryMessage`.
  - `src/types/media.ts` e `src/services/storageDb.ts`: adicionadas preferências `notifyOnScanVerify` (padrão `false`) e `notifyOnlyLongOps` (padrão `true`), mantendo `notifyOnImport`.
  - `src/context/NexusContext.tsx`: persistência dos carimbos de tentativa em `localStorage`, remoção do listener duplicado de `window.focus`, supressão de popups de rotina sem alterações reais, preservação integral do cache/biblioteca em falhas transitórias de leitura e manutenção da varredura manual completa.
  - `src/components/SettingsView.tsx` e `src/components/mobile/MobileSettingsView.tsx`: controles explícitos para configurar notificações de importação, verificação e operações longas.

### 1.4 Erro do Screenshot do GitHub Actions (`b059e7d` — `android-apk.yml`)
- No run `#5` (commit `b059e7d`), o AAPT2 falhou em `processDebugResources` com erro `resource layout/...` na linha 8 de 6 arquivos `nexus_*_info.xml`.
- No estado atual do repositório:
  - Os 7 arquivos `xml/nexus_*_info.xml`, os 7 `layout/widget_nexus_*.xml` e os 15 `drawable/*.xml` existem em `native/android/src/main/res/`.
  - `.gitignore` ancora `/android/` na raiz e mantém `!/native/android/`.
  - Todos os 29 XMLs Android passam no parser XML com **0 erros** e todas as referências `@layout/*` e `@drawable/*` resolvem.
  - `scripts/patch-android-native.mjs` valida todas as referências `@xml`, `@layout`, `@drawable` e `@string` antes de executar o Gradle, e `.github/workflows/android-apk.yml` já usa `actions/setup-java@v5`.
- **Importante:** Este container não possui `java`/`gradle`/`adb`/Android SDK, portanto a compilação real do APK só pode ser confirmada fazendo push/disparo do workflow `android-apk.yml` no GitHub Actions.

---

## 2. Tabela Obrigatória de Status (Widgets & Biblioteca)

| Recurso | Status | Observação |
| :--- | :--- | :--- |
| Botões dos widgets | Implementado, mas não testado | 9 drawables vetoriais aplicados nos 7 layouts Android e SF Symbols no iOS; XMLs validados sintaticamente, sem execução em aparelho físico. |
| Play/Pause | Implementado, mas não testado | `ImageView` com `ic_nexus_play*`/`ic_nexus_pause*` ligado a `ACTION_TOGGLE` no Android e estado `isPlaying` no iOS; sem teste em APK/IPA instalado. |
| Música anterior | Implementado, mas não testado | `ic_nexus_prev` ligado a `ACTION_PREV` em todos os 7 widgets Android; sem teste em aparelho físico. |
| Próxima música | Implementado, mas não testado | `ic_nexus_next` ligado a `ACTION_NEXT` em todos os 7 widgets Android; sem teste em aparelho físico. |
| Sincronização dos controles | Implementado, mas não testado | Todos os widgets consomem as mesmas preferências e intents da sessão única de `NexusPlaybackPlugin`; sem validação em device real. |
| Primeira importação | Implementado, mas não testado | Fluxo inicial preservado e `resolveInitialMediaStoreCursor` coberto por testes unitários; sem teste no MediaStore Android real. |
| Cache da biblioteca | Concluído e testado | Persistência em IndexedDB/localStorage e política de cooldown/cursor persistido validadas por testes unitários e build web. |
| Verificação incremental | Implementado, mas não testado | Cooldown de 30 min e lógica de cursor testados em `librarySyncPolicy.test.ts`; execução nativa `MediaStore` não testada em dispositivo real. |
| Detecção de arquivos novos | Implementado, mas não testado | Integrada ao fluxo incremental existente e `rescanWatchedFolder`; não testada no filesystem Android/iOS real. |
| Detecção de arquivos modificados | Implementado, mas não testado | Mantida na lógica de reconciliação da biblioteca; não testada com alterações reais em aparelho físico. |
| Detecção de arquivos removidos | Implementado, mas não testado | Mantida na varredura manual e reconciliação; não testada com exclusão física em dispositivo real. |
| Notificações repetitivas | Concluído e testado | Listener duplicado de `focus` removido, cooldown persistido em `localStorage` e gating validado por `librarySyncPolicy.test.ts` (sem validação em APK real). |
| Preservação de dados | Concluído e testado | Erros transitórios de leitura não limpam registros existentes na biblioteca; política e build web validados. |
| Desempenho | Parcialmente implementado | Loop `rAF` direto no DOM, remoção de `drop-shadow` no SVG, `React.memo` na waveform e hints GPU implementados; **sem medição real de FPS/CPU/GPU/Perfetto** neste ambiente. |

## 3. Status da Fluidez do Player & Empacotamento Nativo

| Item | Status | Observação |
| :--- | :--- | :--- |
| Fluidez do player (`CircularProgressDial`, `WaveformSeekbar`, abas) | Implementado, mas não testado | Código otimizado e compilado no bundle web; não medido em Android WebView real. |
| Compilação nativa APK (Android) | Limitado pela plataforma | Container sem Java/Gradle/Android SDK; build executado via GitHub Actions (`android-apk.yml`). |
| Compilação nativa IPA (iOS) | Limitado pela plataforma | Container sem macOS/Xcode; build executado via GitHub Actions (`ios-ipa.yml`). |
| Compilação Desktop (EXE / DEB / AppImage) | Limitado pela plataforma | Container sem `electron-builder`/Wine; build executado via GitHub Actions (`release-all.yml`). |
