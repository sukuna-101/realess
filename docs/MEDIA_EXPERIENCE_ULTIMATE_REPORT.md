# NEXUS MEDIA — MEDIA EXPERIENCE ULTIMATE UPDATE

## 1. Diagnóstico do erro no build iOS (GitHub Actions)

O erro reportado na execução do workflow `Build NEXUS MEDIA iOS IPA (Unsigned)` **não foi causado por erro de código Swift, TypeScript, Vite ou Xcode**.

A mensagem `The job was not acquired by Runner of type hosted even after multiple attempts` / `Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times` indica **falta temporária de capacidade nos runners macOS arm64 hospedados pelo GitHub (`macos-latest`)**.

**Mitigação aplicada:**
- `/.github/workflows/ios-ipa.yml`: runner padrão alterado de `macos-latest` para `macos-15` e adicionado seletor manual `macos_runner` (`macos-15`, `macos-14`, `macos-15-intel`, `macos-latest`) para permitir reexecução imediata em outra fila disponível.
- `/.github/workflows/release-all.yml`: job `ios` alterado de `macos-latest` para `macos-15`.

---

## 2. Causas-raiz encontradas e corrigidas na fila de reprodução

1. **Truncamento fixo no player móvel expandido:** `src/components/mobile/MobileExpandedPlayer.tsx` exibia apenas `queue.slice(0, 14)`. Substituído por janela deslizante centrada na faixa atual (`computeCenteredQueueWindow(..., 28)`), com contador real (`X / N`), origem da fila, botões `← +N` / `+N →` e atalho **"Ver todas (N)"**.
2. **Truncamento fixo no player desktop expandido:** `src/components/ExpandedPlayerModal.tsx` exibia apenas `queue.slice(0, 16)`. Substituído por janela deslizante centrada (`computeCenteredQueueWindow(..., 30)`) com origem, contador e **"Ver todas (N)"**.
3. **Resolução O(N²) da fila:** `src/context/NexusContext.tsx` usava `queueIds.map(id => library.find(...))`. Otimizado para `Map<string, MediaItem>` com complexidade **O(N)**.
4. **Ausência de rastreamento da origem (`queueSource`):** criado `/src/utils/queueManager.ts` (com testes unitários em `/src/utils/queueManager.test.ts`), persistindo `queueSource` em `storageDb.ts` e atualizando `NexusContext.tsx` para sincronizar automaticamente a fila quando a playlist de origem sofre adição, remoção, reordenação ou exclusão (sem interromper a faixa tocando).
5. **Origem propagada nos pontos de entrada:** `MobilePlaylistGrid.tsx`, `LibraryViews.tsx`, `MobileAlbumGrid.tsx`, `MobileTrackList.tsx` e `MobileMusicSearch.tsx` agora informam `{ source: ... }` ao iniciar a reprodução.
6. **Paginação progressiva e clareza na fila completa:** `QueueDrawer.tsx` e `MobileQueue.tsx` foram reconstruídos com:
   - Paginação progressiva real (40 itens iniciais + carregamento automático ao rolar + botão **"Carregar mais (+X)"**), suportando filas de 50, 100, 500, 1.000 e 5.000+ faixas sem truncar a fila.
   - Campo de filtro/busca para filas com mais de 10 faixas.
   - Botão **"Atual"** para expandir e rolar diretamente até a música em reprodução.
   - Destaques visuais **"Tocando"** e **"Próxima"**, origem da fila e indicador **"Fim da fila"**.

---

## 3. Redesign dos Widgets Android e Tela de Bloqueio

- **Causa-raiz dos cards brancos no seletor (One UI / HyperOS):** os 7 arquivos `nexus_*_info.xml` não possuíam `android:previewLayout` nem `android:description`. Todos os 7 (e o gerador de fallback em `scripts/patch-android-native.mjs`) foram atualizados com `android:previewLayout`, `android:description`, `android:targetCellWidth` e `android:targetCellHeight`.
- **Fundo dinâmico desfocado pela capa:** `NexusPlaybackPlugin.kt` agora extrai a cor dominante da capa (`extractDominantColor`) e gera um fundo ambiente desfocado leve (`createBlurredCardBackground` via downscale/upscale bilinear + scrim escuro, sem RenderScript obsoleto e seguro para pouca RAM).
- **Todos os 7 widgets atualizados:** `Compacto`, `Horizontal`, `Expandido`, `Minimalista`, `Dark Romance`, `Circular` e `Personalizável` agora exibem o fundo desfocado da capa (`nexus_widget_backdrop`) com scrim de legibilidade (`nexus_widget_scrim.xml`) mantendo controles e progresso.
- **Notificação / Tela de Bloqueio Android:** `buildNotification()` agora aplica `.setColor(cachedAccentColor)` e `.setColorized(true)` no `MediaStyle`.
- **iOS (`NexusPlaybackPlugin.swift` + `NexusMediaWidget.swift`):** atualização leve `positionOnly`, downsampling seguro de capa em 600px, cor dominante em cache (`nexus_widget_accent_hex`) no App Group e suporte a `.systemSmall`, `.systemMedium`, `.systemLarge` e `.accessoryRectangular`.

---

## 4. Tabela obrigatória de status (auditoria honesta)

| Item | Status | Observações reais |
| :--- | :--- | :--- |
| 1. Remoção de limites fixos (`slice(0,14)` / `slice(0,16)`) | Concluído e testado | Removidos e substituídos por janela deslizante centrada sobre a fila completa |
| 2. Motor lógico de fila (`queueManager.ts`) e testes | Concluído e testado | Coberto por testes unitários (10 a 5.000 faixas, janela, paginação e sincronização) |
| 3. Resolução O(N) da fila com `Map` no `NexusContext` | Concluído e testado | Substitui lookup linear O(N²) durante renderização e trocas de faixa |
| 4. Persistência e propagação de `queueSource` | Concluído e testado | Salvo em `storageDb.ts` e enviado por playlists, álbuns, biblioteca e busca |
| 5. Sincronização da fila ao editar/excluir playlist | Concluído e testado | Adicionar, remover, reordenar e excluir refletem na fila preservando a faixa ativa |
| 6. Paginação progressiva em `QueueDrawer` e `MobileQueue` | Implementado, mas não testado | Carregamento incremental (40 por página), busca e botão "Atual"; validado por build/tipos, não testado com 1.000+ arquivos em aparelho real |
| 7. Destaques "Tocando", "Próxima" e "Fim da fila" | Implementado, mas não testado | Interface concluída e validada em compilação; falta validação visual em dispositivo físico |
| 8. Experiência da tela de bloqueio Android (`MediaStyle`) | Implementado, mas não testado | Cor dinâmica (`setColorized(true)`), capa, título/artista/álbum e ações nativas; exige APK compilado no CI e teste em aparelho |
| 9. Redesign dos 7 widgets Android com fundo desfocado | Implementado, mas não testado | Layouts e `RemoteViews` atualizados com `nexus_widget_backdrop` e `nexus_widget_scrim`; exige compilação Gradle |
| 10. Correção de preview no seletor Android (`previewLayout`) | Implementado, mas não testado | Adicionado `android:previewLayout`, `description` e `targetCell*` nos 7 XMLs; depende de teste no One UI / HyperOS |
| 11. Experiência da tela de bloqueio iOS (`MPNowPlayingInfoCenter`) | Implementado, mas não testado | Plugin Swift atualizado com downsampling e cor dominante; não testado em iPhone real |
| 12. Widgets iOS WidgetKit (Small/Medium/Large/Lock Screen) | Limitado pela plataforma | Implementado em SwiftUI, porém exige macOS/Xcode, App Groups e assinatura Apple para execução real em iPhone |
| 13. Controles de mídia Windows (SMTC) e Linux (MPRIS) | Implementado, mas não testado | Integrados via `navigator.mediaSession` no Electron/Chromium; não testados em Windows/Linux reais neste ambiente |
| 14. Sincronização do `NEXUS FLOAT PLAYER` com fila/áudio único | Concluído e testado | Consome o mesmo contexto e motor de áudio sem instância duplicada |
| 15. Mitigação do erro de capacidade do runner macOS no CI | Implementado, mas não testado | Alterado para `macos-15` + seletor manual de runner; depende de reexecução no GitHub Actions |
| 16. Validação de recursos Android (`patch-android-native.mjs`) | Concluído e testado | Sintaxe e referências conferidas localmente; execução do Gradle ocorre no GitHub Actions |
| 17. Compilação Web (`compile_applet`, `lint_applet`, `build:release`) | Concluído e testado | Validado neste ambiente (detalhes abaixo) |
| 18. Compilação nativa APK / IPA / EXE / DEB / AppImage | Pendente | Este container não possui Java/Gradle, Xcode, Wine ou electron-builder; gerar via GitHub Actions |
| 19. Testes em dispositivos físicos (Samsung, Redmi, iPhone, PC) | Pendente | Não há aparelhos físicos conectados neste ambiente |
| 20. Busca externa `letras.mus.br` sem bloqueio | Limitado pela plataforma | Requisições diretas de IPs de nuvem sofrem WAF 403 do provedor; fallback local/alternativo preservado |
