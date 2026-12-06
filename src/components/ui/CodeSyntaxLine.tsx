import React from 'react';

const KEYWORDS = new Set([
  'import',
  'from',
  'def',
  'return',
  'if',
  'else',
  'elif',
  'not',
  'and',
  'or',
  'in',
  'const',
  'let',
  'var',
  'function',
  'new',
  'void',
  'int',
  'char',
  'include',
  'for',
  'while',
  'true',
  'false',
  'True',
  'False',
  'None',
  'null',
]);

export function CodeSyntaxLine({ line }: { line: string }) {
  if (!line) {
    return <span> </span>;
  }

  const trimmed = line.trimStart();
  if (trimmed.startsWith('#include')) {
    return <span className="text-purple-300">{line}</span>;
  }
  if (trimmed.startsWith('#') || trimmed.startsWith('//')) {
    return <span className="text-[#6b7280] italic">{line}</span>;
  }

  // Tokenize strings, words, numbers, and symbols safely
  const tokenRegex = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`|\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+\b)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <span key={`p-${keyIdx++}`} className="text-[#9ca3af]">
          {line.slice(lastIndex, match.index)}
        </span>
      );
    }

    const token = match[0];
    if (
      (token.startsWith('"') && token.endsWith('"')) ||
      (token.startsWith("'") && token.endsWith("'")) ||
      (token.startsWith('`') && token.endsWith('`'))
    ) {
      parts.push(
        <span key={`s-${keyIdx++}`} className="text-emerald-300/95">
          {token}
        </span>
      );
    } else if (KEYWORDS.has(token)) {
      parts.push(
        <span key={`k-${keyIdx++}`} className="text-sky-300 font-medium">
          {token}
        </span>
      );
    } else if (/^\d+$/.test(token)) {
      parts.push(
        <span key={`n-${keyIdx++}`} className="text-amber-300">
          {token}
        </span>
      );
    } else {
      parts.push(
        <span key={`w-${keyIdx++}`} className="text-[#e4e4e7]">
          {token}
        </span>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    parts.push(
      <span key={`end-${keyIdx++}`} className="text-[#9ca3af]">
        {line.slice(lastIndex)}
      </span>
    );
  }

  return <>{parts}</>;
}
