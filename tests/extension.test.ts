import test from 'node:test';
import assert from 'node:assert/strict';
import type * as vscode from 'vscode';
import {
  SVG_DOCUMENT_SELECTOR,
  SVG_OUTLINE_METADATA,
  registerSvgExtension,
  resolveDefaultProviders,
  type ExtensionLogger,
  type ExtensionSubscriptionSink,
  type VscodeRegistrationHost,
} from '../src/extension.ts';

test('registerSvgExtension registers both providers and pushes all disposables to subscriptions', () => {
  const disposed: string[] = [];
  const subscriptions: vscode.Disposable[] = [];
  const context: ExtensionSubscriptionSink = { subscriptions };

  let capturedSelector: vscode.DocumentSelector | undefined;
  let capturedMetadata: vscode.DocumentSymbolProviderMetadata | undefined;

  const host: VscodeRegistrationHost = {
    registerFileDecorationProvider() {
      return { dispose: () => { disposed.push('decoration-reg'); } };
    },
    registerDocumentSymbolProvider(selector, _provider, metaData) {
      capturedSelector = selector;
      capturedMetadata = metaData;
      return { dispose: () => { disposed.push('outline-reg'); } };
    },
  };

  const fileDecorationProvider: vscode.FileDecorationProvider & vscode.Disposable = {
    provideFileDecoration: () => undefined,
    dispose: () => { disposed.push('decoration-provider'); },
  };
  const documentSymbolProvider: vscode.DocumentSymbolProvider = {
    provideDocumentSymbols: () => [],
  };

  const result = registerSvgExtension(context, host, {
    fileDecorationProvider,
    documentSymbolProvider,
  });

  assert.equal(result.fileDecorationRegistered, true);
  assert.equal(result.documentSymbolRegistered, true);
  assert.deepEqual(capturedSelector, SVG_DOCUMENT_SELECTOR);
  assert.deepEqual(capturedMetadata, SVG_OUTLINE_METADATA);
  assert.equal(subscriptions.length, 3);

  for (const item of subscriptions) {
    item.dispose();
  }
  assert.deepEqual(disposed, ['decoration-reg', 'decoration-provider', 'outline-reg']);
});

test('SVG_DOCUMENT_SELECTOR matches .svg files across file, untitled, xml, and svg language contexts', () => {
  assert.ok(
    SVG_DOCUMENT_SELECTOR.some((filter) => filter.scheme === 'file' && filter.pattern === '**/*.svg'),
  );
  assert.ok(
    SVG_DOCUMENT_SELECTOR.some((filter) => filter.language === 'xml' && filter.pattern === '**/*.svg'),
  );
  assert.ok(SVG_DOCUMENT_SELECTOR.some((filter) => filter.language === 'svg'));
});

test('resolveDefaultProviders instantiates valid named provider classes when modules exist', () => {
  const warnings: string[] = [];
  const logger: ExtensionLogger = { warn: (msg) => warnings.push(msg) };

  class MockDecorationProvider {
    provideFileDecoration(): undefined {
      return undefined;
    }
  }
  class MockOutlineProvider {
    provideDocumentSymbols(): [] {
      return [];
    }
  }

  const providers = resolveDefaultProviders((specifier) => {
    if (specifier === './decoration/SvgFileDecorationProvider') {
      return { SvgFileDecorationProvider: MockDecorationProvider };
    }
    if (specifier === './outline/SvgDocumentSymbolProvider') {
      return { SvgDocumentSymbolProvider: MockOutlineProvider };
    }
    throw Object.assign(new Error(`Cannot find module '${specifier}'`), { code: 'MODULE_NOT_FOUND' });
  }, logger);

  assert.ok(providers.fileDecorationProvider instanceof MockDecorationProvider);
  assert.ok(providers.documentSymbolProvider instanceof MockOutlineProvider);
  assert.deepEqual(warnings, []);
});

test('resolveDefaultProviders skips missing provider modules gracefully without throwing', () => {
  const warnings: string[] = [];
  const logger: ExtensionLogger = { warn: (msg) => warnings.push(msg) };

  const providers = resolveDefaultProviders((specifier) => {
    throw Object.assign(new Error(`Cannot find module '${specifier}'`), { code: 'MODULE_NOT_FOUND' });
  }, logger);

  assert.equal(providers.fileDecorationProvider, undefined);
  assert.equal(providers.documentSymbolProvider, undefined);
  assert.equal(warnings.length, 2);
});
