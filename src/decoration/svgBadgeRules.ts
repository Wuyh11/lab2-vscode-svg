/** Only local files whose final path component ends in .svg are badge candidates. */
export function isSvgFilePath(fsPath: string, isDirectory = false): boolean {
  if (isDirectory || /[\\/]$/.test(fsPath)) {
    return false;
  }

  return /\.svg$/i.test(fsPath);
}
