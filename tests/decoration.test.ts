import test from 'node:test';
import assert from 'node:assert/strict';
import type * as vscode from 'vscode';
import { isSvgFilePath } from '../src/decoration/svgBadgeRules.ts';
import { SvgFileDecorationProvider } from '../src/decoration/SvgFileDecorationProvider.ts';

function uri(fsPath: string, scheme = 'file'): vscode.Uri {
  return { fsPath, scheme } as vscode.Uri;
}

test('SVG badge rule accepts .svg suffix regardless of case', () => {
  assert.equal(isSvgFilePath('example.svg'), true);
  assert.equal(isSvgFilePath('UPPER.SVG'), true);
  assert.equal(isSvgFilePath('C:\\drawings\\mixed.SvG'), true);
});

test('SVG badge rule rejects other file suffixes', () => {
  assert.equal(isSvgFilePath('notes.txt'), false);
  assert.equal(isSvgFilePath('example.svg.bak'), false);
  assert.equal(isSvgFilePath('example.svg.txt'), false);
});

test('SVG badge rule rejects directories named with .svg', () => {
  assert.equal(isSvgFilePath('foo.svg', true), false);
  assert.equal(isSvgFilePath('foo.svg/'), false);
  assert.equal(isSvgFilePath('C:\\drawings\\foo.svg\\'), false);
});

test('provider badges only existing local SVG files', async () => {
  const checked: string[] = [];
  const provider = new SvgFileDecorationProvider(async (candidate) => {
    checked.push(candidate.fsPath);
    return true;
  });

  assert.deepEqual(await provider.provideFileDecoration(uri('example.svg')), {
    badge: '[]', tooltip: 'SVG file',
  });
  assert.deepEqual(await provider.provideFileDecoration(uri('UPPER.SVG')), {
    badge: '[]', tooltip: 'SVG file',
  });
  assert.equal(await provider.provideFileDecoration(uri('notes.txt')), undefined);
  assert.equal(await provider.provideFileDecoration(uri('example.svg.bak')), undefined);
  assert.equal(await provider.provideFileDecoration(uri('remote.svg', 'untitled')), undefined);
  assert.deepEqual(checked, ['example.svg', 'UPPER.SVG']);
});

test('provider does not badge .svg directories or paths that end in a separator', async () => {
  const provider = new SvgFileDecorationProvider(async () => false);
  assert.equal(await provider.provideFileDecoration(uri('foo.svg')), undefined);
  assert.equal(await provider.provideFileDecoration(uri('foo.svg/')), undefined);
});

test('provider tolerates files removed before stat completes', async () => {
  const provider = new SvgFileDecorationProvider(async () => {
    throw new Error('File not found');
  });
  assert.equal(await provider.provideFileDecoration(uri('gone.svg')), undefined);
});
