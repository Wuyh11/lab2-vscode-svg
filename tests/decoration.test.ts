import test from 'node:test';
import assert from 'node:assert/strict';
import { isSvgFilePath } from '../src/decoration/svgBadgeRules.ts';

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
