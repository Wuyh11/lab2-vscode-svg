import type * as vscode from 'vscode';

/**
 * Document selectors covering `.svg` files regardless of whether VSCode
 * associates them with `xml`, `svg`, `plaintext`, or untitled buffers.
 */
export const SVG_DOCUMENT_SELECTOR: readonly vscode.DocumentFilter[] = [
  { scheme: 'file', pattern: '**/*.svg' },
  { scheme: 'untitled', pattern: '**/*.svg' },
  { language: 'xml', pattern: '**/*.svg' },
  { language: 'svg' },
];

export const SVG_OUTLINE_METADATA: vscode.DocumentSymbolProviderMetadata = {
  label: 'SVG Outline',
};

export interface ExtensionLogger {
  warn(message: string): void;
}

export interface VscodeRegistrationHost {
  registerFileDecorationProvider(provider: vscode.FileDecorationProvider): vscode.Disposable;
  registerDocumentSymbolProvider(
    selector: vscode.DocumentSelector,
    provider: vscode.DocumentSymbolProvider,
    metaData?: vscode.DocumentSymbolProviderMetadata,
  ): vscode.Disposable;
}

export interface ExtensionProviders {
  readonly fileDecorationProvider?: vscode.FileDecorationProvider;
  readonly documentSymbolProvider?: vscode.DocumentSymbolProvider;
}

export interface ExtensionSubscriptionSink {
  readonly subscriptions: { push(...items: vscode.Disposable[]): number };
}

export interface RegistrationResult {
  readonly fileDecorationRegistered: boolean;
  readonly documentSymbolRegistered: boolean;
}

type ProviderConstructor<T> = new () => T;

const DEFAULT_LOGGER: ExtensionLogger = {
  warn(message: string): void {
    console.warn(`[lab2-vscode-svg] ${message}`);
  },
};

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isDisposable(value: unknown): value is vscode.Disposable {
  return isObjectRecord(value) && typeof value['dispose'] === 'function';
}

function isFileDecorationProvider(value: unknown): value is vscode.FileDecorationProvider {
  return isObjectRecord(value) && typeof value['provideFileDecoration'] === 'function';
}

function isDocumentSymbolProvider(value: unknown): value is vscode.DocumentSymbolProvider {
  return isObjectRecord(value) && typeof value['provideDocumentSymbols'] === 'function';
}

function isConstructor<T>(value: unknown): value is ProviderConstructor<T> {
  return typeof value === 'function';
}

function isTargetModuleMissing(error: unknown, modulePath: string): boolean {
  if (!isObjectRecord(error)) {
    return false;
  }
  const code = error['code'];
  const message = typeof error['message'] === 'string' ? error['message'] : '';
  return code === 'MODULE_NOT_FOUND' && message.includes(modulePath);
}

function resolveProviderModule<T>(
  modulePath: string,
  exportName: string,
  validator: (candidate: unknown) => candidate is T,
  loader: (specifier: string) => unknown,
  logger: ExtensionLogger,
): T | undefined {
  let loaded: unknown;
  try {
    loaded = loader(modulePath);
  } catch (error: unknown) {
    if (isTargetModuleMissing(error, modulePath)) {
      logger.warn(`Optional provider module "${modulePath}" is not present yet; skipping registration.`);
      return undefined;
    }
    const reason = error instanceof Error ? error.message : String(error);
    logger.warn(`Failed to load provider module "${modulePath}": ${reason}`);
    return undefined;
  }

  const candidateExport = isObjectRecord(loaded)
    ? (loaded[exportName] ?? loaded['default'])
    : loaded;

  try {
    const instance = isConstructor<T>(candidateExport)
      ? new candidateExport()
      : candidateExport;

    if (validator(instance)) {
      return instance;
    }

    logger.warn(`Module "${modulePath}" does not export a valid ${exportName}.`);
    return undefined;
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : String(error);
    logger.warn(`Failed to instantiate ${exportName} from "${modulePath}": ${reason}`);
    return undefined;
  }
}

/**
 * Resolves Member 2 (`SvgFileDecorationProvider`) and Member 4 (`SvgDocumentSymbolProvider`)
 * when their modules are present, allowing incremental parallel development without compile errors.
 */
export function resolveDefaultProviders(
  loader: (specifier: string) => unknown = (specifier) => require(specifier),
  logger: ExtensionLogger = DEFAULT_LOGGER,
): ExtensionProviders {
  const fileDecorationProvider = resolveProviderModule(
    './decoration/SvgFileDecorationProvider',
    'SvgFileDecorationProvider',
    isFileDecorationProvider,
    loader,
    logger,
  );
  const documentSymbolProvider = resolveProviderModule(
    './outline/SvgDocumentSymbolProvider',
    'SvgDocumentSymbolProvider',
    isDocumentSymbolProvider,
    loader,
    logger,
  );
  return { fileDecorationProvider, documentSymbolProvider };
}

/**
 * Registers available SVG providers with the VSCode host and binds all disposables
 * to `context.subscriptions` for deterministic cleanup on deactivation.
 */
export function registerSvgExtension(
  context: ExtensionSubscriptionSink,
  host: VscodeRegistrationHost,
  providers: ExtensionProviders,
): RegistrationResult {
  let fileDecorationRegistered = false;
  let documentSymbolRegistered = false;

  if (providers.fileDecorationProvider) {
    const disposable = host.registerFileDecorationProvider(providers.fileDecorationProvider);
    context.subscriptions.push(disposable);
    if (isDisposable(providers.fileDecorationProvider)) {
      context.subscriptions.push(providers.fileDecorationProvider);
    }
    fileDecorationRegistered = true;
  }

  if (providers.documentSymbolProvider) {
    const disposable = host.registerDocumentSymbolProvider(
      SVG_DOCUMENT_SELECTOR,
      providers.documentSymbolProvider,
      SVG_OUTLINE_METADATA,
    );
    context.subscriptions.push(disposable);
    if (isDisposable(providers.documentSymbolProvider)) {
      context.subscriptions.push(providers.documentSymbolProvider);
    }
    documentSymbolRegistered = true;
  }

  return { fileDecorationRegistered, documentSymbolRegistered };
}

function createVscodeHost(): VscodeRegistrationHost {
  // Loaded lazily so pure Node unit tests can import registration helpers without a VSCode host.
  const vscodeApi = require('vscode') as typeof vscode;
  return {
    registerFileDecorationProvider: (provider) =>
      vscodeApi.window.registerFileDecorationProvider(provider),
    registerDocumentSymbolProvider: (selector, provider, metaData) =>
      vscodeApi.languages.registerDocumentSymbolProvider(selector, provider, metaData),
  };
}

export function activate(context: vscode.ExtensionContext): void {
  const providers = resolveDefaultProviders();
  const host = createVscodeHost();
  registerSvgExtension(context, host, providers);
}

export function deactivate(): void {
  // All registered providers and disposables are cleaned up via context.subscriptions.
}
