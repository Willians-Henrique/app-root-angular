import { addErrorHandler, registerApplication, start, type LifeCycles } from 'single-spa';

interface AppConfig {
  environment: string;
  importMap: string;
}

interface ManifestEntry {
  entrypoint: string;
  module: string;
}

interface MfeImportMap {
  imports: Record<string, string>;
  manifest: ManifestEntry[];
}

interface SystemLoader {
  addImportMap(map: { imports: Record<string, string> }, baseUrl: string): void;
  import(name: string): Promise<LifeCycles>;
}

declare global {
  interface Window {
    System?: SystemLoader;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseAppConfig(value: unknown): AppConfig {
  if (
    !isRecord(value) ||
    typeof value['environment'] !== 'string' ||
    !value['environment'].trim() ||
    typeof value['importMap'] !== 'string' ||
    !value['importMap'].trim()
  ) {
    throw new Error('Configuração da aplicação inválida: informe environment e importMap.');
  }
  return { environment: value['environment'], importMap: value['importMap'] };
}

export function parseMfeImportMap(value: unknown): MfeImportMap {
  if (!isRecord(value) || !isRecord(value['imports']) || !Array.isArray(value['manifest'])) {
    throw new Error('Import map inválido: informe imports e manifest.');
  }

  const imports: Record<string, string> = {};
  for (const [name, url] of Object.entries(value['imports'])) {
    if (!name.trim() || typeof url !== 'string' || !url.trim()) {
      throw new Error('Import map inválido: cada módulo deve ter nome e URL.');
    }
    const resolved = new URL(url, document.baseURI);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      throw new Error(`Protocolo inválido para o módulo ${name}.`);
    }
    imports[name] = url;
  }

  const routes = new Set<string>();
  const manifest: ManifestEntry[] = value['manifest'].map((entry: unknown) => {
    if (
      !isRecord(entry) ||
      typeof entry['entrypoint'] !== 'string' ||
      !/^\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(entry['entrypoint']) ||
      typeof entry['module'] !== 'string' ||
      !Object.hasOwn(imports, entry['module'])
    ) {
      throw new Error('Manifest inválido: informe rota absoluta e módulo presente em imports.');
    }
    if (routes.has(entry['entrypoint'])) {
      throw new Error(`Rota duplicada no manifest: ${entry['entrypoint']}.`);
    }
    routes.add(entry['entrypoint']);
    return { entrypoint: entry['entrypoint'], module: entry['module'] };
  });

  for (const [index, entry] of manifest.entries()) {
    for (const other of manifest.slice(index + 1)) {
      if (
        entry.module !== other.module &&
        (entry.entrypoint.startsWith(`${other.entrypoint}/`) ||
          other.entrypoint.startsWith(`${entry.entrypoint}/`))
      ) {
        throw new Error(`Rotas de módulos diferentes se sobrepõem: ${entry.entrypoint} e ${other.entrypoint}.`);
      }
    }
  }

  return { imports, manifest };
}

export function matchesRoute(pathname: string, route: string, basePath: string): boolean {
  const base = basePath.replace(/\/+$/, '');
  const fullRoute = `${base}${route}`;
  return pathname === fullRoute || pathname.startsWith(`${fullRoute}/`);
}

async function fetchJson(url: URL): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Falha ao carregar ${url.href}: HTTP ${response.status}.`);
  }
  return response.json();
}

export function showOrchestrationError(error: unknown): void {
  console.error('Erro na orquestração de microfrontends:', error);
  const element = document.getElementById('startup-error');
  if (element) {
    element.textContent = 'Não foi possível carregar a aplicação ou um microfrontend. Consulte o console.';
    element.hidden = false;
  }
}

export async function initializeMicrofrontends(): Promise<void> {
  const system = window.System;
  if (!system) {
    throw new Error('SystemJS não foi carregado.');
  }

  const configUrl = new URL('config/app-config.json', document.baseURI);
  const config = parseAppConfig(await fetchJson(configUrl));
  const importMapUrl = new URL(config.importMap, document.baseURI);
  const importMap = parseMfeImportMap(await fetchJson(importMapUrl));
  system.addImportMap({ imports: importMap.imports }, importMapUrl.href);

  const routesByModule = new Map<string, string[]>();
  for (const entry of importMap.manifest) {
    const routes = routesByModule.get(entry.module) ?? [];
    routes.push(entry.entrypoint);
    routesByModule.set(entry.module, routes);
  }

  addErrorHandler(showOrchestrationError);
  const basePath = new URL(document.baseURI).pathname;
  for (const [name, routes] of routesByModule) {
    registerApplication({
      name,
      app: () => system.import(name),
      activeWhen: (location) => routes.some((route) => matchesRoute(location.pathname, route, basePath)),
    });
  }
  start({ urlRerouteOnly: true });
}
