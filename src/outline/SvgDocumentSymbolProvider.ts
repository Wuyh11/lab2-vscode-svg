import * as vscode from 'vscode';
import { SvgOutlineParser } from '../parser/SvgOutlineParser';
import type { SourceRange, SvgOutlineNode } from '../parser/SvgOutlineTypes';
import { symbolKindFor } from './symbolKindMap';

function validatedRange(document: vscode.TextDocument, { start, end }: SourceRange): vscode.Range {
  return document.validateRange(new vscode.Range(
    Math.max(0, start.line), Math.max(0, start.character),
    Math.max(0, end.line), Math.max(0, end.character),
  ));
}

function toSymbol(document: vscode.TextDocument, node: SvgOutlineNode): vscode.DocumentSymbol {
  const range = validatedRange(document, node.range);
  const opening = validatedRange(document, node.selectionRange);
  const selection = range.intersection(opening) ?? new vscode.Range(range.start, range.start);
  const symbol = new vscode.DocumentSymbol(node.label, '', symbolKindFor(node.tagName), range, selection);
  symbol.children = node.children.map(child => toSymbol(document, child));
  return symbol;
}

export class SvgDocumentSymbolProvider implements vscode.DocumentSymbolProvider {
  provideDocumentSymbols(document: vscode.TextDocument, token?: vscode.CancellationToken): vscode.DocumentSymbol[] {
    try {
      if (token?.isCancellationRequested) return [];
      const roots = SvgOutlineParser.parse(document.getText());
      if (token?.isCancellationRequested) return [];
      return roots.map(root => toSymbol(document, root));
    } catch {
      // A transient invalid buffer must not leave stale navigation targets behind.
      return [];
    }
  }
}
