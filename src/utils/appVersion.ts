export const APP_VERSION = '2.0.0';
export const APP_RELEASE_NAME = 'Master 2.0 — Multiplataforma & Studio';
export const APP_GITHUB_REPO = 'sukuna-101/realess';

export interface ChangelogEntry {
  title: string;
  detail: string;
}

export const APP_CHANGELOG_V200: ChangelogEntry[] = [
  {
    title: 'Tela de carregamento 100% opaca',
    detail: 'Zero transparência ou vazamento da interface de fundo ao abrir em qualquer resolução ou plataforma.',
  },
  {
    title: 'Player na tela de bloqueio & controles OS',
    detail: 'Android (MediaSessionCompat + capa + curtir + ações) e iOS (MPRemoteCommandCenter + artwork em segundo plano).',
  },
  {
    title: '6 Widgets nativos para Android',
    detail: 'Compacto, Horizontal, Expandido, Minimalista, Dark Romance e Personalizável com cores, transparência e barra de progresso.',
  },
  {
    title: 'Mini Player pop-up flutuante',
    detail: 'Janela independente sempre no topo no Windows/Linux (tray + Ctrl+Shift+M) e sobreposição móvel no Android.',
  },
  {
    title: 'NEXUS STUDIO exclusivo para Desktop',
    detail: 'Controle de opacidade por elemento, vidro/blur, cores hex/RGB, gradientes, tipografia, 10 presets e perfis JSON ao vivo.',
  },
  {
    title: 'Correção definitiva do APK Universal',
    detail: 'Recursos @xml e layouts de widgets verificados antes do Gradle, compatibilidade com Redmi, MIUI, HyperOS e Android 6+.',
  },
];

export const APP_CHANGELOG_V110: ChangelogEntry[] = [
  {
    title: 'Tela de abertura animada',
    detail: 'Entrada fluida no Android, iOS e PC com anel luminoso e barra de carregamento.',
  },
  {
    title: 'Estúdio de Temas & Papéis de Parede',
    detail: 'Escolha cores de destaque, use sua própria foto de fundo e ajuste opacidade e desfoque ao vivo.',
  },
  {
    title: 'Player em Vinil & 4 estilos visuais',
    detail: 'Disco giratório com anel de progresso arrastável e skins: Vinil Circular, Capa Clássica, Aura Glow e Minimalista.',
  },
  {
    title: 'Amplificador real de 0% a 200%',
    detail: 'Ganho extra com limitador automático de segurança disponível no celular e no computador.',
  },
  {
    title: 'Radar de músicas e álbuns em vinil',
    detail: 'Varredura animada de pastas locais e novo visual de capas com disco saindo pela lateral.',
  },
  {
    title: 'Experiência PC reorganizada',
    detail: 'Início no formato Para você com abas rápidas, 4 listas inteligentes coloridas e painel com brilho da capa.',
  },
];

export function triggerSplashReplay(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('nm:replay-splash'));
}
