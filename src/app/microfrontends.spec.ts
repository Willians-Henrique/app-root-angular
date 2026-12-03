import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerApplication, start } from 'single-spa';
import { initializeMicrofrontends, matchesRoute, parseAppConfig, parseMfeImportMap } from './microfrontends';

vi.mock('single-spa', () => ({
  addErrorHandler: vi.fn(),
  registerApplication: vi.fn(),
  start: vi.fn(),
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  delete window.System;
});

describe('configuração dos microfrontends', () => {
  it('aceita um manifest com múltiplas rotas para o mesmo módulo', () => {
    const config = {
      imports: { '@academico/alunos': 'http://localhost:9001/main.js' },
      manifest: [
        { entrypoint: '/alunos', module: '@academico/alunos' },
        { entrypoint: '/matriculas', module: '@academico/alunos' },
      ],
    };

    expect(parseMfeImportMap(config)).toEqual(config);
  });

  it('rejeita módulos ausentes e rotas sobrepostas de módulos diferentes', () => {
    expect(() => parseMfeImportMap({
      imports: {},
      manifest: [{ entrypoint: '/alunos', module: '@academico/alunos' }],
    })).toThrow();

    expect(() => parseMfeImportMap({
      imports: { a: '/a.js', b: '/b.js' },
      manifest: [
        { entrypoint: '/alunos', module: 'a' },
        { entrypoint: '/alunos/detalhes', module: 'b' },
      ],
    })).toThrow();
  });

  it('rejeita configuração de ambiente incompleta', () => {
    expect(() => parseAppConfig({ environment: 'local' })).toThrow();
  });

  it('considera o caminho base e o limite entre segmentos', () => {
    expect(matchesRoute('/portal/alunos/123', '/alunos', '/portal/')).toBe(true);
    expect(matchesRoute('/portal/alunos-antigos', '/alunos', '/portal/')).toBe(false);
    expect(matchesRoute('/alunos', '/alunos', '/')).toBe(true);
  });

  it('carrega o import map e registra uma aplicação por módulo', async () => {
    const addImportMap = vi.fn();
    window.System = { addImportMap, import: vi.fn() };
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ environment: 'local', importMap: 'config/mfe-importmaps.local.json' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          imports: { '@academico/alunos': 'http://localhost:9001/main.js' },
          manifest: [
            { entrypoint: '/alunos', module: '@academico/alunos' },
            { entrypoint: '/matriculas', module: '@academico/alunos' },
          ],
        }),
      }));

    await initializeMicrofrontends();

    expect(addImportMap).toHaveBeenCalledOnce();
    expect(registerApplication).toHaveBeenCalledOnce();
    expect(registerApplication).toHaveBeenCalledWith(
      expect.objectContaining({ name: '@academico/alunos' }),
    );
    expect(start).toHaveBeenCalledOnce();
  });
});
