import type { SourcePosition, SvgOutlineNode } from './SvgOutlineTypes';

type OpenElement = Omit<SvgOutlineNode, 'range' | 'children'> & {
  children: SvgOutlineNode[];
};

const invalidXmlChar = /[\x00-\x08\x0B\x0C\x0E-\x1F\uD800-\uDFFF\uFFFE\uFFFF]/u;
const entities = new Map([
  ['&amp;', '&'], ['&lt;', '<'], ['&gt;', '>'], ['&quot;', '"'], ['&apos;', "'"],
]);

/** Decode only built-in and numeric references. A bare '&' invalidates the input. */
function decodeXml(value: string): string | undefined {
  if (!value.includes('&')) return value;
  const decoded = value.replace(/&(?:(?:[a-z]+|#\d+|#x[\da-fA-F]+);)?/g, (ref) => {
    if (!ref.startsWith('&#')) return entities.get(ref) ?? '\0';
    const code = ref[2] === 'x' ? parseInt(ref.slice(3), 16) : parseInt(ref.slice(2), 10);
    // Each reference must stand alone, even when two surrogate values are adjacent.
    if (code > 0x10FFFF || (code >= 0xD800 && code <= 0xDFFF)) return '\0';
    return String.fromCodePoint(code);
  });
  return invalidXmlChar.test(decoded) ? undefined : decoded;
}

/** A fresh scanner per edit. Only publish a tree once every element is closed. */
export class SvgOutlineParser {
  private readonly text: string;
  private offset = 0;
  private line = 0;
  private lineStart = 0;
  private readonly stack: OpenElement[] = [];
  private readonly roots: SvgOutlineNode[] = [];

  private constructor(text: string) {
    this.text = text;
  }

  static parse(text: string): SvgOutlineNode[] {
    if (invalidXmlChar.test(text)) return [];
    return new SvgOutlineParser(text).parseDocument();
  }

  private parseDocument(): SvgOutlineNode[] {
    while (this.offset < this.text.length) {
      const next = this.text.indexOf('<', this.offset);
      const end = next === -1 ? this.text.length : next;
      const content = this.text.slice(this.offset, end);
      if (!this.stack.length && content.trim()) return [];
      if (content.includes(']]>') || decodeXml(content) === undefined) return [];
      this.advanceTo(end);
      if (next === -1) break;

      if (this.text.startsWith('<!--', next)) {
        // The first double hyphen must terminate the comment.
        if (!this.skipUntil('--', next + 4) || !this.read(/>/y)) return [];
      } else if (this.text.startsWith('<?', next)) {
        if (!this.skipUntil('?>', next + 2)) return [];
      } else if (this.text.startsWith('<![CDATA[', next)) {
        if (!this.stack.length || !this.skipUntil(']]>', next + 9)) return [];
      } else if (this.text.startsWith('<!DOCTYPE', next)) {
        // Skip simple SVG doctypes without loading external resources or expanding DTDs.
        if (this.stack.length || this.roots.length) return [];
        if (!this.read(/<!DOCTYPE\s+/y) || !this.readName()) return [];
        if (!this.read(/(?:[^"'<>\[]|"[^"]*"|'[^']*')*>/y)) return [];
      } else if (!this.readElement()) {
        return [];
      }
    }
    return this.stack.length ? [] : this.roots;
  }

  private readElement(): boolean {
    const start = this.position();
    const closing = this.text.startsWith('</', this.offset);
    this.advanceTo(this.offset + (closing ? 2 : 1));
    const tagName = this.readName();
    if (!tagName) return false;

    if (closing) {
      const element = this.stack.pop();
      if (!element || element.tagName !== tagName || !this.read(/\s*>/y)) return false;
      this.finish(element);
      return true;
    }

    if (this.roots.length) return false; // A second document element.
    const attributes = new Set<string>();
    let id: string | undefined;
    while (this.read(/\s+/y)) {
      if (this.text[this.offset] === '>' || this.text[this.offset] === '/') break;
      const name = this.readName();
      if (!name || attributes.has(name) || !this.read(/\s*=\s*/y)) return false;
      attributes.add(name);

      // A '>' inside quotes is part of the value, not the end of the tag.
      const quoted = this.read(/"[^"<]*"|'[^'<]*'/y);
      if (!quoted) return false;
      const value = decodeXml(quoted.slice(1, -1));
      if (value === undefined) return false;
      if (name === 'id') id = value.trim();
    }

    const terminator = this.read(/\/?>/y);
    if (!terminator) return false;
    const element: OpenElement = {
      tagName,
      ...(id ? { id } : {}),
      label: id ? `${tagName}#${id}` : tagName,
      selectionRange: { start, end: this.position() },
      children: [],
    };
    if (terminator === '/>') {
      this.finish(element);
    } else {
      this.stack.push(element);
    }
    return true;
  }

  private finish(element: OpenElement): void {
    const siblings = this.stack.at(-1)?.children ?? this.roots;
    siblings.push({
      ...element,
      range: { start: element.selectionRange.start, end: this.position() },
    });
  }

  private readName(): string | undefined {
    return this.read(/[:_\p{L}][\p{L}\p{M}\p{N}_.:\u00B7-]*/uy);
  }

  /** Sticky patterns must match at the cursor, never past a broken token. */
  private read(pattern: RegExp): string | undefined {
    pattern.lastIndex = this.offset;
    const match = pattern.exec(this.text);
    if (!match) return undefined;
    this.advanceTo(pattern.lastIndex);
    return match[0];
  }

  private skipUntil(delimiter: string, from: number): boolean {
    const end = this.text.indexOf(delimiter, from);
    if (end === -1) return false;
    this.advanceTo(end + delimiter.length);
    return true;
  }

  private position(): SourcePosition {
    return { line: this.line, character: this.offset - this.lineStart };
  }

  private advanceTo(end: number): void {
    while (this.offset < end) {
      const ch = this.text[this.offset++];
      if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && this.text[this.offset] === '\n') this.offset++;
        this.line++;
        this.lineStart = this.offset;
      }
    }
  }
}
