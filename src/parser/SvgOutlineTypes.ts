/** Zero-based line and UTF-16 character offset, matching VS Code positions. */
export interface SourcePosition {
  readonly line: number;
  readonly character: number;
}

/** Half-open source interval [start, end). */
export interface SourceRange {
  readonly start: SourcePosition;
  readonly end: SourcePosition;
}

export interface SvgOutlineNode {
  readonly tagName: string;
  readonly id?: string;
  readonly label: string;
  /** Entire element, including its closing tag and descendants. */
  readonly range: SourceRange;
  /** Opening tag, equal to range for a self-closing element. */
  readonly selectionRange: SourceRange;
  readonly children: readonly SvgOutlineNode[];
}
