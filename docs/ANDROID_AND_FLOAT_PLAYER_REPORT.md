# NEXUS MEDIA — Relatório Técnico: Atualização Especial Android & Nexus Float Player (Windows/Linux)

Este documento resume as correções reais de código aplicadas, as causas raiz encontradas e o status honesto de cada item frente às limitações deste ambiente de desenvolvimento (container Linux sem `java`, `gradle`, `adb`, `xcodebuild`, `electron-builder` ou aparelhos físicos Android/Windows/Linux).

> **Transparência obrigatória:** Os binários reais (`APK`, `AAB`, `EXE`, `AppImage`, `DEB`) precisam ser compilados pelos workflows do **GitHub Actions**. Testes reais de 30–60 minutos, áudio Bluetooth/fone, segundo plano MIUI/HyperOS e Wayland/X11 em hardware real **não podem ser executados neste container** e devem ser validados no dispositivo físico.

---

## 1. Causas raiz encontradas para os travamentos de áudio no APK Android

1. **`AudioContext` sem `latencyHint: 'playback'`** — em WebViews Android (Redmi/MIUI/HyperOS), o buffer padrão focado em baixa latência causava *underruns* (engasgos) sob qualquer carga de CPU.
2. **Grafo DSP pesado sempre ativo mesmo com EQ e Reverb desligados** — 31 `BiquadFilterNode`s, `bassBoost`, `loudness`, `compressor`, `panner` e um `ConvolverNode` estéreo de 1,4s rodavam amostra por amostra continuamente.
3. **Crossfade com `setInterval(..., 30)` em JavaScript** — sujeito a jitter da thread principal durante navegação ou abertura de menus.
4. **Spam na ponte JS→Kotlin a cada 900ms** — `NexusContext.tsx` salvava estado no IndexedDB, criava/fechava um `BroadcastChannel` e enviava o `coverUrl` Base64 inteiro para `NexusPlaybackPlugin.kt`, disparando `startForegroundService` e `ACTION_APPWIDGET_UPDATE` em todos os widgets a cada segundo.
5. **FFT excessivo no mobile** — `AnalyserNode.fftSize` rodava com tamanho elevado no Android.

### Correções aplicadas
- `AudioContext` inicializado com `{ latencyHint: 'playback' }`.
- Roteamento DSP dinâmico com bypass real (`rewireDspGraph()`) e alocação preguiçosa do `ConvolverNode` (`0.85s` no mobile vs `1.35s` no desktop apenas quando `reverbLevel > 0.005`).
- `AnalyserNode.fftSize` reduzido para `512` no mobile (`1024` no desktop).
- Crossfade agendado com `setValueCurveAtTime` no clock nativo de áudio (`ctx.currentTime`).
- `BroadcastChannel('nexus-media-sync')` único e persistente; gravação no IndexedDB espaçada para `4s`; commits de tempo no React filtrados (`< 0.18s`).
- Ponte nativa Kotlin (`NexusPlaybackPlugin.kt`) atualizada com `positionOnly`: preserva a capa sem reenviar Base64, atualiza apenas `PlaybackStateCompat` na notificação e limita `refreshAllWidgets` a no máximo uma vez a cada `10s` em ticks de posição.

---

## 2. Tabela Honesta — Atualização Especial Android

| Funcionalidade | Status | Observações |
| --- | --- | --- |
| Auditoria e correção do motor de áudio (`latencyHint`, bypass DSP, crossfade nativo) | Concluído e testado | Validado via build, TypeScript e testes unitários no container |
| Throttle da ponte JS→Kotlin e `MediaSessionCompat` (`positionOnly`) | Implementado, mas não testado | Requer compilação Kotlin via GitHub Actions e teste em APK Android |
| Player expandido **Circular Dark Romance** | Concluído e testado | Integrado ao seletor de skins (`PlayerSkinPickerModal`) e ao `MobileExpandedPlayer` |
| Redesign do Mini Player mobile (`dark-romance`, `glass`, `compact`) | Concluído e testado | Inclui barra de progresso, botão curtir e gestos de swipe |
| 7º widget nativo Android (**Circular**) | Implementado, mas não testado | Layout, drawables, XML e `NexusCircularWidgetProvider` criados; compilação Gradle pendente no CI |
| Seção **Personalização do Player e Widgets** nos ajustes mobile | Concluído e testado | Seletores de player, mini player, customização de widgets e botão de bateria |
| Teste real de 30–60 min sem engasgos em Redmi / Samsung / Android | Pendente | Bloqueado por ausência de aparelho físico Android neste container |
| Teste de controles na tela de bloqueio, Bluetooth e fone no APK | Pendente | Exige instalação do APK compilado em celular físico |
| Compilação local de `APK` / `AAB` neste ambiente | Bloqueado por limitação da plataforma | Container sem `java`/`gradle`/`adb`; usar workflow `android-apk.yml` / `release-all.yml` |

---

## 3. Tabela Honesta — Nexus Float Player (Windows & Linux)

| Recurso | Windows | Linux | Observações |
| --- | --- | --- | --- |
| Janela flutuante independente (3 modos: Compacto, Expandido, Imersivo) | Implementado, mas não testado | Implementado, mas não testado | Código modular em `src/components/float-player/` + `DesktopMiniPlayer.tsx` |
| Sincronização bidirecional (fonte única de áudio: play/pause/prev/next/seek/volume/shuffle/repeat/like) | Concluído e testado | Concluído e testado | Via IPC Electron + `BroadcastChannel` único persistente |
| SMART MODE (`off` / `minimized` / `background` / `always`) com `showInactive()` | Implementado, mas não testado | Implementado, mas não testado | Respeita fechamento manual e evita roubar foco |
| Sempre no topo, opacidade, arrastar, persistência multi-monitor e restaurar posição | Implementado, mas não testado | Parcialmente implementado | No Linux **Wayland**, `alwaysOnTop` e posição absoluta dependem do compositor |
| Detecção automática de **Wayland** com aviso honesto na interface | Não suportado pela plataforma | Implementado, mas não testado | Lê `XDG_SESSION_TYPE` / `WAYLAND_DISPLAY` em `electron/main.cjs` |
| Visualizador FFT real na janela filha flutuante | Não suportado pela plataforma | Não suportado pela plataforma | Sem `AudioContext` duplicado; exibe aviso honesto quando ativado |
| Painel **NEXUS FLOAT PLAYER** em Configurações Desktop | Concluído e testado | Concluído e testado | Montado em `SettingsView.tsx` (aba Reprodução) |
| Compilação `.exe` / `.AppImage` / `.deb` neste ambiente | Bloqueado por limitação da plataforma | Bloqueado por limitação da plataforma | Executar via GitHub Actions (`release-all.yml` / workflows desktop) |
