# NEXUS MEDIA — Relatório Técnico Master 2.0 (v2.0.0)

## 1. Correção Crítica do Build Android (Causa Raiz Encontrada)
No log real do GitHub Actions (`Run #4`, repositório `sukuna-101/realess`):
```text
ERROR: AndroidManifest.xml:55: AAPT: error: resource xml/nexus_player_widget_info not found.
```
**Causa:** A referência `@xml/nexus_player_widget_info` no manifesto falhava quando o arquivo XML não estava presente na pasta `android/app/src/main/res/xml/` durante a etapa AAPT2.

**Correção aplicada:**
- Adicionados os 6 XMLs de definição de widget, 6 layouts XML e 3 drawables arredondados em `native/android/src/main/res/`.
- Removido `android:layout_marginHorizontal` (API 26+) em favor de `layout_marginStart`/`layout_marginEnd` para compatibilidade real com **Android 6.0+ (API 23)** e modelos Redmi antigos.
- `scripts/patch-android-native.mjs` agora:
  - Copia `drawable`, `layout`, `xml`, `plugins` e `widgets`.
  - Gera fallback automático para `nexus_player_widget_info.xml` e demais XMLs críticos caso faltem.
  - Valida **todos** os `@xml/...` do `AndroidManifest.xml` antes do Gradle iniciar (interrompe com erro claro se faltar algo).
  - Adiciona `androidx.media:media:1.7.0` (obrigatório para `MediaSessionCompat` / `MediaStyle`).
- `.github/workflows/android-apk.yml` exibe a listagem real de `res/xml`, `res/layout` e `res/drawable` antes de compilar.

## 2. Tela de Carregamento 100% Opaca
- `src/components/SplashScreen.tsx` recebeu fundo sólido `#050508` com `z-[9999]`, `role="dialog"`, `aria-modal="true"` e camada radial Dark Romance **interna** ao container opaco.
- `src/App.tsx` oculta o shell desktop e mobile (`visibility: hidden`) enquanto a tela de abertura está visível, eliminando qualquer transparência ou flash da interface de fundo.

## 3. Player Externo, Tela de Bloqueio, Widgets & Pop-up
### Android (`native/android/`)
- **`NexusPlaybackPlugin.kt`**: `MediaSessionCompat` + `NotificationCompat.MediaStyle` com capa decodificada em segundo plano (seguro contra OOM, redimensionada para ≤ 512px), título, artista, álbum, botões **Anterior / Reproduzir-Pausar / Próxima / Curtir**, barra de progresso e `NexusMediaActionReceiver` devolvendo ações ao player JS.
- **6 Widgets Nativos Redimensionáveis**:
  1. Compacto (`NexusCompactWidgetProvider`)
  2. Horizontal (`NexusHorizontalWidgetProvider`)
  3. Expandido (`NexusExpandedWidgetProvider`)
  4. Minimalista (`NexusMinimalWidgetProvider`)
  5. Dark Romance (`NexusDarkRomanceWidgetProvider`)
  6. Personalizável (`NexusCustomWidgetProvider` — cores, opacidade e visibilidade configuráveis pelo app em *Definições*).
- **`NexusOverlayPlugin.kt`**: mantém letras flutuantes e adiciona **`NexusFloatingPlayerService`** (mini player flutuante arrastável sobre outros apps, com capa, título, anterior/play-pause/próxima, minimizar em bolha, fechar e toque para abrir o app).

### iOS (`native/ios/`)
- **`NexusPlaybackPlugin.swift`**: adiciona `MPRemoteCommandCenter` completo (`play`, `pause`, `toggle`, `next`, `prev`, `changePlaybackPosition`, `like`) + carregamento assíncrono de capa em `MPMediaItemArtwork` + `AVAudioSession` de segundo plano.
- **`native/ios/WidgetExtension/`**: templates prontos em Swift para **WidgetKit** (`NexusMediaWidget.swift`) e **Live Activities / Dynamic Island** (`NexusLiveActivity.swift`). *Nota honesta:* ativar a extensão de widget em `.ipa` exige conta Apple Developer, App Group (`group.app.nexusmedia.local`) e assinatura no Xcode.

### Windows & Linux (`electron/`)
- Novo **`electron/preload.cjs`** (bridge seguro com `contextIsolation: true`).
- **`electron/main.cjs`** atualizado com:
  - Janela independente **`miniWindow`** (`?mode=mini-player`) sempre no topo, sem bordas opcionais, arrastável, redimensionável e com transparência ajustável.
  - Ícone e menu na **bandeja do sistema (Tray)** com controles de mídia.
  - Atalho global **`Ctrl+Shift+M`** (`CommandOrControl+Shift+M`) para mostrar/ocultar o Mini Player.
  - Opção de manter a música tocando ao fechar a janela principal, iniciar minimizado e abrir o Mini Player ao dar Play.
- **`src/components/DesktopMiniPlayer.tsx`**: funciona tanto no Electron quanto em pop-up do navegador (sincronizado via `BroadcastChannel`).

## 4. NEXUS STUDIO — Exclusivo para Desktop
- Criados `src/utils/nexusStudio.ts` e `src/components/NexusStudioModal.tsx` (`hidden md:flex`, nunca carregado no `MobileShell`).
- **10 presets prontos**: Dark Romance, Midnight Purple, Ocean Blue, Crimson Night, Cyber Neon, Pure Black, Glassmorphism, Minimal Dark, Aurora, Custom Studio.
- Opacidade por elemento (11 áreas), presets Sólido/Translúcido/Fosco/Glass, cores hex + RGB + gradientes, arredondamento/bordas/sombras/glow/blur/fontes/escala/animações, prévia ao vivo, perfis (salvar, renomear, duplicar, excluir, exportar/importar JSON) e restauração do padrão.

## 5. Sistema de Versão & Atualizações
- Versão atualizada para **`v2.0.0`** (`package.json` + `src/utils/appVersion.ts`), preservando histórico da `v1.1.0`.
- Novo `src/utils/updateChecker.ts` + `src/components/UpdateCheckCard.tsx` consultando a API de Releases do GitHub (`sukuna-101/realess`) **sem nunca instalar automaticamente** sem consentimento.

## 6. O que é compilado externamente (Limitação Honesta do Ambiente)
Este ambiente web não possui Java/Gradle/Android SDK, Xcode ou `electron-builder` instalados localmente. Os binários finais são gerados pelos workflows já configurados em `.github/workflows/`:
- **Android Universal APK** (`android-apk.yml`) — Xiaomi Redmi / Note / MIUI / HyperOS / Samsung / Motorola / etc. (32-bit e 64-bit).
- **Windows EXE** (NSIS + Portable) & **Linux AppImage / DEB** (`desktop-win-linux.yml`).
- **iOS IPA Unsigned** (`ios-ipa.yml`).
- **Release unificado** (`release-all.yml` ao criar uma tag `v2.0.0`).
- **ZIP limpo do código-fonte**: execute `node scripts/create-project-zip.mjs`.

Para APK **assinado para Play Store** (`.apk` / `.aab` release) configure os segredos `ANDROID_KEYSTORE_*` no GitHub. Para **IPA assinado / WidgetKit / Dynamic Island** assine via Xcode com conta Apple Developer.
