import test from 'node:test';
import assert from 'node:assert/strict';
import { SvgOutlineParser } from '../src/parser/SvgOutlineParser.ts';
import type { SvgOutlineNode } from '../src/parser/SvgOutlineTypes.ts';

function only(nodes: readonly SvgOutlineNode[]): SvgOutlineNode {
  assert.equal(nodes.length, 1);
  return nodes[0];
}

test('nested groups retain svg > g#flowchart > g#node-start > rect#start', () => {
  const svg = `<svg>
  <g id="flowchart">
    <g id="node-start">
      <rect id="start" width="120" height="40" />
    </g>
  </g>
</svg>`;
  const root = only(SvgOutlineParser.parse(svg));
  assert.equal(root.label, 'svg');
  const flowchart = only(root.children);
  assert.equal(flowchart.label, 'g#flowchart');
  const group = only(flowchart.children);
  assert.equal(group.label, 'g#node-start');
  const rect = only(group.children);
  assert.equal(rect.label, 'rect#start');
  assert.deepEqual(rect.selectionRange.start, { line: 3, character: 6 });
  assert.equal(rect.children.length, 0);
});

test('an element without id displays its tag without an undefined suffix', () => {
  const root = only(SvgOutlineParser.parse('<svg><text>Hello</text></svg>'));
  const text = only(root.children);
  assert.equal(text.tagName, 'text');
  assert.equal(text.id, undefined);
  assert.equal(text.label, 'text');
  assert.notEqual(text.label, 'text#undefined');
});

test('reparsing after two edits adds a node and then updates its id', () => {
  const initial = '<svg><g id="flowchart"><rect id="start" /></g></svg>';
  const withText = '<svg><g id="flowchart"><rect id="start" /><text>Start</text></g></svg>';
  const changedId = '<svg><g id="flowchart"><rect id="begin" /><text>Start</text></g></svg>';

  const first = only(only(SvgOutlineParser.parse(initial)).children);
  assert.deepEqual(first.children.map((node) => node.label), ['rect#start']);

  const second = only(only(SvgOutlineParser.parse(withText)).children);
  assert.deepEqual(second.children.map((node) => node.label), ['rect#start', 'text']);

  const third = only(only(SvgOutlineParser.parse(changedId)).children);
  assert.deepEqual(third.children.map((node) => node.label), ['rect#begin', 'text']);
  assert.equal(third.children[0].id, 'begin');
});

test('incomplete and malformed XML returns an array without throwing', () => {
  const inputs = [
    '<svg><rect id="a"',
    '<svg><g id="flowchart"><rect id="a" /></svg>',
    '',
    '%%% not XML ###',
  ];
  for (const input of inputs) {
    assert.doesNotThrow(() => SvgOutlineParser.parse(input), input);
    const result = SvgOutlineParser.parse(input);
    assert.ok(Array.isArray(result), input);
    assert.deepEqual(result, [], input);
  }
});
