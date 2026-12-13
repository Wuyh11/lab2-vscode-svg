import { SymbolKind } from 'vscode';

export function symbolKindFor(tagName: string): SymbolKind {
  switch (tagName.slice(tagName.lastIndexOf(':') + 1)) {
    case 'svg': return SymbolKind.Module;
    case 'g':
    case 'defs':
    case 'symbol': return SymbolKind.Namespace;
    case 'text':
    case 'tspan':
    case 'title':
    case 'desc': return SymbolKind.String;
    case 'use': return SymbolKind.Variable;
    default: return SymbolKind.Object;
  }
}
