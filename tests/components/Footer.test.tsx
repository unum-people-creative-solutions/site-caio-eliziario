import { render, screen, within } from '@testing-library/react';
import Footer from '@/components/Footer';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { usePathname } from 'next/navigation';
import { LeadProvider } from '@/context/LeadContext';

vi.mock('next/navigation', () => ({
  usePathname: vi.fn(),
}));

const LINKS = ['Início', 'Áreas de Atuação', 'Sobre', 'Contato'];

function linksDeNavegacao(pathname: string) {
  vi.mocked(usePathname).mockReturnValue(pathname);
  render(
    <LeadProvider>
      <Footer />
    </LeadProvider>,
  );
  const nav = screen.getByRole('heading', { name: 'Navegação' }).parentElement!;
  return LINKS.map((nome) => within(nav).getByRole('link', { name: nome }).getAttribute('href'));
}

describe('Footer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('C1 na home os links do footer apontam para as âncoras da página', () => {
    expect(linksDeNavegacao('/')).toEqual(['#inicio', '#areas', '#sobre', '#contato']);
  });

  it('C2 fora da home os links do footer levam às seções da home', () => {
    expect(linksDeNavegacao('/blog/algum-post')).toEqual(['/#inicio', '/#areas', '/#sobre', '/#contato']);
  });

  it('C3 na calculadora o contato do footer leva à home', () => {
    expect(linksDeNavegacao('/calculadora-reajuste-plano-de-saude')[3]).toBe('/#contato');
  });
});
