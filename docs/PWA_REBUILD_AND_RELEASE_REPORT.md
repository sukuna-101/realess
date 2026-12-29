# NEXUS MEDIA v2.0.0 — Relatório de Reconstrução do PWA e Integração ao Release

Data: 2026-12-28  
Versão: `2.0.0` (mesma base compartilhada `src/` dos aplicativos nativos)

---

## 1. Resumo Executivo

O PWA do **NEXUS MEDIA** foi atualizado diretamente sobre o projeto existente, preservando integralmente os aplicativos nativos (`Android`, `iOS`, `Windows`, `Linux`), a identidade visual **Dark Romance**, os dados locais e os recursos já construídos.

Agora o PWA conta com:
- **Instalação e ciclo de vida controlados** (`registerType: 'prompt'`), evitando recarregamentos automáticos que interrompam a reprodução de áudio/vídeo.
- **Painel real de controle PWA** em Configurações (Desktop e Mobile -> Sobre), exibindo estado de conexão, Service Worker, cota real de armazenamento (`navigator.storage.estimate()`), proteção de persistência (`navigator.storage.persist()`), verificação manual de atualização e limpeza segura apenas do cache de interface (preservando IndexedDB/biblioteca/playlists).
- **Manifest enriquecido** com `lang: 'pt-BR'`, `dir: 'ltr'`, `orientation: 'any'`, `launch_handler`, ícones `any` e `maskable` separados, `share_target`, `file_handlers` e **4 atalhos rápidos** (`Músicas`, `Playlists`, `Audio Lab`, `Galeria`) conectados ao roteamento por `?section=`.
- **Integração oficial ao pipeline de build e release** via `scripts/package-web-pwa.mjs`, gerando `release/web-pwa/`, o pacote `release/NEXUS-MEDIA-v2.0.0-web-pwa.zip`, checksums SHA-256 e configs prontas para hospedagem estática (`_headers`, `_redirects`, `404.html`).

---

## 2. Principais Alterações Realizadas

### PWA e Experiência Web
- **`vite.config.ts`**:
  - Alterado `VitePWA` de `registerType: 'autoUpdate'` para `registerType: 'prompt'`.
  - Mantidos ícones `any` e `maskable` separados, `devOptions: { enabled: true, type: 'module' }`, `share_target` e `file_handlers`.
  - Adicionados `lang: 'pt-BR'`, `dir: 'ltr'`, `orientation: 'any'`, `prefer_related_applications: false`, `categories`, `launch_handler: { client_mode: 'focus-existing' }` e 4 `shortcuts`.
  - Configurados `cleanupOutdatedCaches: true`, `navigateFallback: '/index.html'` e `globIgnores: ['**/assets/aistudio/**']`.
- **`src/components/PWAUpdateBanner.tsx`** (novo):
  - Banner Dark Romance para atualização controlada ("Atualizar agora" / "Depois") e aviso discreto "Pronto para uso offline".
  - Ignora registro de Service Worker quando em execução dentro de wrappers nativos (`isNativeAndroidRuntime()`, `isNativeIOSRuntime()`, `getElectronAPI()`).
  - Gerencia checagem periódica (a cada 60 min com aba visível e online) usando `useRef` com limpeza em unmount.
- **`src/components/PWAStatusCard.tsx`** (novo):
  - Centro de controle PWA integrado a `SettingsView.tsx` e `MobileSettingsView.tsx` (subpágina `Sobre`).
  - Mostra instalação (botão nativo ou guia para iOS Safari), estado online/offline, estado do Service Worker, uso/cota via Storage API, botão **Verificar atualização**, **Proteger armazenamento** e **Limpar cache da interface**.
  - Exibe nota transparente sobre diferenças entre Web/PWA e aplicativos nativos.
- **`src/utils/pwaValidation.ts`** & **`src/utils/pwaValidation.test.ts`** (novos):
  - `resolveShortcutSection(search)` com allowlist segura para os atalhos do manifest (`?section=`).
  - `validateWebManifest(manifest, assetExists)` para validação estrutural automatizada.
- **`src/App.tsx`**:
  - Montado `<PWAUpdateBanner />` dentro do `NexusShell`.
  - Conectada a leitura inicial de `?section=` para abrir diretamente a seção escolhida pelo atalho instalado.

### Empacotamento, Hospedagem e CI/CD
- **`public/_headers`** & **`public/_redirects`** (novos):
  - Cabeçalhos de segurança e cache (`no-cache` para `/index.html`, `/sw.js`, `/registerSW.js`, `/manifest.webmanifest`; cache imutável de 1 ano para `/assets/*`). Sem `X-Frame-Options` restritivo para compatibilidade com pré-visualização em iframe.
  - Fallback SPA `/* /index.html 200` para Cloudflare Pages e Netlify.
- **`scripts/package-web-pwa.mjs`** (novo):
  - Valida existência de `index.html`, `manifest.webmanifest`, `sw.js` e todos os 6 ícones obrigatórios.
  - Valida estrutura do manifest e separação entre ícones `any` e `maskable`.
  - Copia `dist/` limpo para `release/web-pwa/` (excluindo `assets/aistudio/`), gera `404.html` para GitHub Pages, garante `_headers` e `_redirects`, empacota `release/NEXUS-MEDIA-v2.0.0-web-pwa.zip` usando `fflate` (`zipSync`) e grava `release/SHA256SUMS-web-pwa.txt`.
- **`package.json`**:
  - Novos scripts: `"package:pwa"` e `"validate:pwa"`.
- **Workflows GitHub Actions**:
  - `.github/workflows/web-pwa.yml` (novo): executa `lint`, `test`, `package:pwa` e publica artefatos `release/web-pwa/`, `*.zip` e `SHA256SUMS-web-pwa.txt`.
  - `.github/workflows/release-all.yml`: adicionado job `web-pwa`, incluído em `publish-release.needs` e incluído `*.zip` na geração unificada de `SHA256SUMS.txt` e release GitHub.
  - `.github/workflows/ci-quality-gate.yml`: adicionada validação `npm run validate:pwa` após `npm run build:release`.
- **`scripts/verify-build-env.mjs`**:
  - Atualizada lista de arquivos obrigatórios para incluir `scripts/package-web-pwa.mjs`, `public/_headers`, `public/_redirects`, `ci-quality-gate.yml` e `web-pwa.yml`.

---

## 3. Recursos Disponíveis no PWA vs Limitações Reais do Navegador

### Funcionando na Web/PWA
- Interface completa desktop e mobile com identidade **Dark Romance** e temas personalizáveis.
- Reprodução de áudio local, equalizador/DSP via Web Audio API, letras sincronizadas (LRC), Multi-Queue e Flow Mode.
- Reprodução de vídeo/galeria compatíveis com os codecs do navegador, leitor de documentos/PDF, Audio Lab, Analytics, Conversor e Transferência.
- Armazenamento local em IndexedDB, backup/restauração, atalhos rápidos do manifest, `share_target`, `file_handlers`, instalação standalone e uso offline após carregamento inicial.

### Limitações Honestas da Plataforma Web (dependem dos Apps Nativos)
- Sem varredura automática irrestrita de pastas do sistema operacional em segundo plano.
- Sem widgets nativos na tela inicial do Android/iOS ou janela sempre-no-topo do sistema operacional.
- No iOS Safari (WebKit), instalação é manual (*Compartilhar -> Adicionar à Tela de Início*) e o gerenciamento de armazenamento/cota e codecs segue as restrições do WebKit.

---

## 4. Verificações Executadas Neste Ambiente

| Verificação | Resultado Real |
| --- | --- |
| `tsc --noEmit` (`lint_applet`) | **PASS** (0 erros) |
| Build de desenvolvimento/validação (`compile_applet`) | **PASS** |
| `node --check scripts/package-web-pwa.mjs` | **PASS** |
| `npm test` | **PASS** (`136/136` testes aprovados, incluindo `pwaValidation.test.ts`) |
| `npm run audit:env` | **PASS** (estrutura completa validada; `Node.js v22.24.0`) |
| `npm run package:pwa` | **PASS** (`✓ built in 1.67s`, `108` entradas precache / `10606.39 KiB`) |

Observações técnicas registradas:
- O aviso `[INEFFECTIVE_DYNAMIC_IMPORT]` para `PlayerSkinPickerModal.tsx` e `EqualizerPanel.tsx` permanece inalterado por também serem importados estaticamente em modais/views principais; não afeta funcionalidade.
- Não há `package-lock.json` versionado neste repositório (`npm audit` retorna `ENOLOCK`).
- Este container **não possui** `java`, `gradle`, `adb`, `xcodebuild`, `wine` nem `electron-builder`; os pacotes nativos (`.apk`, `.aab`, `.ipa`, `.exe`, `.AppImage`, `.deb`) continuam sendo compilados exclusivamente via GitHub Actions.
- Não foi feito teste manual em navegador real ou aparelho físico (iOS/Android) dentro deste container.

---

## 5. Artefatos Efetivamente Gerados

| Artefato | Detalhes |
| --- | --- |
| `release/web-pwa/` | **107 arquivos**, **10.54 MB** descompactado (inclui `index.html`, `404.html`, `_headers`, `_redirects`, `manifest.webmanifest`, `sw.js`, `workbox-*.js`, 6 ícones e `src/assets/images/*` de temas/capas empacotados) |
| `release/NEXUS-MEDIA-v2.0.0-web-pwa.zip` | **6.92 MB** |
| `release/SHA256SUMS-web-pwa.txt` | `6fada292a233820fe96dcab5c9df027d668930aa165321a48b853f0c359ab9db  NEXUS-MEDIA-v2.0.0-web-pwa.zip` |

> Não há código-fonte TypeScript dentro de `release/web-pwa/src/`; a pasta contém apenas as 7 imagens `.jpg` de capas/banners referenciadas pelo build.

---

## 6. Como Publicar a Versão Web / PWA

- **Cloudflare Pages**: publique o conteúdo de `release/web-pwa/` (ou configure build `npm run package:pwa` e saída `release/web-pwa`). `_headers` e `_redirects` já estão incluídos.
- **Netlify**: arraste `release/web-pwa/` ou aponte o publish directory para `release/web-pwa`. `_headers` e `_redirects` já estão incluídos.
- **GitHub Pages**: publique `release/web-pwa/` (já inclui `404.html` para fallback SPA). *Nota*: caso publique em subcaminho (`/nome-do-repo/`), ajuste `base`, `scope` e `start_url` para esse subcaminho antes de compilar.

---

## 7. Como Regenerar os Artefatos

- **Somente PWA localmente**:
  ```bash
  npm run package:pwa
  ```
- **Somente revalidar `dist/` já compilado e regerar `release/web-pwa/`**:
  ```bash
  npm run validate:pwa
  ```
- **Pipeline completo (Web PWA + Android + iOS + Windows + Linux)**:
  Envie as alterações para o GitHub (`sukuna-101/realess`) para acionar `.github/workflows/web-pwa.yml` (push/PR/dispatch) ou crie/dispare `.github/workflows/release-all.yml` para gerar todos os instaladores + o zip Web/PWA e o `SHA256SUMS.txt` unificado.
