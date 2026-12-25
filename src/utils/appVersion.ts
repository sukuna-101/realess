export const APP_VERSION = '1.1.0';
export const APP_RELEASE_NAME = 'Edição Vinil & Temas';

export const APP_CHANGELOG_V110: { title: string; detail: string }[] = [
  {
    title: 'Tela de abertura animada',
    detail: 'Entrada fluida sem piscar a tela no Android, iOS e PC, com anel luminoso e barra de carregamento.',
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
