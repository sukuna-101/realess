# Instalação, Build e Empacotamento — NEXUS MEDIA v2.0.0 (Master 2.0)

Consulte também o relatório completo em [`docs/MASTER_2_0_REPORT.md`](./MASTER_2_0_REPORT.md).
Para gerar um arquivo ZIP limpo do código-fonte: `node scripts/create-project-zip.mjs`.

## 1. Release Automática de Todas as Plataformas (Recomendado)

O repositório está pronto para gerar **todos os executáveis e instaladores** automaticamente no GitHub Actions:
- **Android:** `NEXUS-MEDIA-v2.0.0-android-universal.apk` (compatível com todos os modelos Redmi/Xiaomi/POCO/Samsung/Motorola Android 6.0+ 32/64-bit; APK/AAB assinado se os secrets `ANDROID_KEYSTORE_*` estiverem configurados)
- **Windows:** `NEXUS-MEDIA-Setup-2.0.0-x64.exe` (instalador NSIS) e `NEXUS-MEDIA-Portable-2.0.0-x64.exe`
- **Linux:** `NEXUS-MEDIA-2.0.0-x64.AppImage` e `NEXUS-MEDIA-2.0.0-x64.deb`
- **iOS:** `NEXUS-MEDIA-v2.0.0-ios-unsigned.ipa` (para instalar via AltStore/Sideloadly ou assinar no Xcode)

### Como gerar a Release `v2.0.0`
1. Envie o código atualizado para o repositório no GitHub (`main`).
2. Crie e envie a tag de versão:
   ```bash
   git tag v2.0.0
   git push origin v2.0.0
   ```
3. O workflow `.github/workflows/release-all.yml` compila Android, Windows, Linux e iOS em paralelo e publica uma **GitHub Release** com todos os instaladores anexados.
   - Você também pode disparar manualmente em **Actions → Release All Platforms → Run workflow**.

> **Otimização automática:** o comando `npm run build:release` executa `vite build` e remove `dist/assets/aistudio/` (mídia de referência usada apenas no ambiente de desenvolvimento, ~85 MB) antes de empacotar, sem apagar nada de `public/`.

---

## 2. Build Local — Web / PWA & Servidor LAN

```bash
npm install --legacy-peer-deps
npm run lint
npm test
npm run build
NODE_ENV=production npm start
```

---

## 3. Build Local — Android (APK / AAB)

Arquivos nativos em `native/android/` (`NexusMediaStorePlugin`, `NexusPlaybackPlugin` com `FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK` para Android 14+, `NexusOverlayPlugin` de letras flutuantes e Widget 4×1).

```bash
npm run build:release
npm install --no-save --legacy-peer-deps @capacitor/core@^7 @capacitor/cli@^7 @capacitor/android@^7
npx cap add android
node scripts/patch-android-native.mjs
npx cap sync android
cd android && ./gradlew assembleDebug
```
O script `scripts/patch-android-native.mjs` aplica automaticamente:
- versão e `versionCode` sincronizados com `package.json` (`1.1.0` / `10100`);
- ícones do NEXUS MEDIA e fundo escuro `#050508` na inicialização;
- permissões, serviços, widget e registro dos plugins na `MainActivity`.

### APK/AAB assinado no GitHub Actions (opcional)
Adicione em **Settings → Secrets and variables → Actions**:
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

---

## 4. Build Local — iOS (IPA / TestFlight / App Store)

Arquivos nativos em `native/ios/Plugin/` (`NexusFileProviderPlugin.swift` e `NexusPlaybackPlugin.swift`).

```bash
npm run build:release
npm install --no-save --legacy-peer-deps @capacitor/core@^7 @capacitor/cli@^7 @capacitor/ios@^7
npx cap add ios
node scripts/patch-ios-native.mjs
npx cap sync ios
npx cap open ios
```
O script `scripts/patch-ios-native.mjs` aplica automaticamente:
- versão (`MARKETING_VERSION` / `CFBundleShortVersionString` = `1.1.0`) e build number (`10100`);
- ícone 1024×1024 do NEXUS MEDIA (redimensionado via `sips` no macOS);
- chaves de áudio em segundo plano, arquivos e Face ID no `Info.plist`;
- registro automático dos plugins `.swift` no `App.xcodeproj` quando o gem Ruby `xcodeproj` está disponível (no CI já é instalado automaticamente).

No Xcode (para TestFlight/App Store): selecione seu **Team** em *Signing & Capabilities* e execute **Product → Archive**.

---

## 5. Build Local — Desktop Windows (`.exe`) & Linux (`.AppImage` / `.deb`)

Configurado em `electron/main.cjs` e `electron-builder.json` com porta local fixa `127.0.0.1:41783` (mantendo biblioteca, playlists, EQ e PIN persistentes) e fundo `#050508`.

```bash
npm install --legacy-peer-deps
npm install --no-save --legacy-peer-deps electron electron-builder

# Windows (NSIS Setup + Portable .exe)
npm run package:win

# Linux (AppImage + DEB)
npm run package:linux
```
Os executáveis e instaladores são salvos na pasta `release/`.
