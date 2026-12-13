import type * as vscode from 'vscode';
import { isSvgFilePath } from './svgBadgeRules';

type FileCheck = (uri: vscode.Uri) => Promise<boolean>;

async function isFile(uri: vscode.Uri): Promise<boolean> {
  // VSCode is available when the extension runs, but need not be loaded by Node tests.
  const vscodeApi = require('vscode') as typeof vscode;
  const { type } = await vscodeApi.workspace.fs.stat(uri);
  return (type & vscodeApi.FileType.File) !== 0
    && (type & vscodeApi.FileType.Directory) === 0;
}

export class SvgFileDecorationProvider implements vscode.FileDecorationProvider {
  constructor(private readonly fileCheck: FileCheck = isFile) {}

  async provideFileDecoration(uri: vscode.Uri): Promise<vscode.FileDecoration | undefined> {
    if (uri.scheme !== 'file' || !isSvgFilePath(uri.fsPath)) {
      return undefined;
    }

    try {
      if (!await this.fileCheck(uri)) {
        return undefined;
      }
    } catch {
      // Files can disappear between Explorer enumeration and decoration lookup.
      return undefined;
    }

    return { badge: '[]', tooltip: 'SVG file' };
  }
}
