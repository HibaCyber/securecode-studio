import React from 'react';
import type { CodeLanguage } from '@/src/types/security';

const KEYWORDS: Record<CodeLanguage, Set<string>> = {
  Python: new Set([
    'import',
    'from',
    'as',
    'def',
    'return',
    'if',
    'else',
    'elif',
    'not',
    'and',
    'or',
    'in',
    'is',
    'True',
    'False',
    'None',
    'for',
    'while',
    'try',
    'except',
    'with',
    'class',
    'raise',
  ]),
  JavaScript: new Set([
    'import',
    'from',
    'export',
    'const',
    'let',
    'var',
    'function',
    'return',
    'if',
    'else',
    'new',
    'async',
    'await',
    'try',
    'catch',
    'true',
    'false',
    'null',
    'undefined',
  ]),
  Java: new Set([
    'import',
    'public',
    'private',
    'class',
    'void',
    'return',
    'if',
    'else',
    'new',
    'static',
    'final',
    'String',
    'int',
    'boolean',
    'true',
    'false',
    'null',
  ]),
  C: new Set([
    'void',
    'int',
    'char',
    'const',
    'return',
    'if',
    'else',
    'for',
    'while',
    'sizeof',
    'struct',
    'NULL',
  ]),
};

/**
 * Lightweight, safe React-JSX syntax highlighter (zero raw HTML injection).
 */
export function highlightCodeLine(line: string, language: CodeLanguage): React.ReactNode {
  if (!line) return ' ';

  const trimmed = line.trimStart();
  // Full-line comments or C preprocessor directives
  if (
    (language === 'Python' && trimmed.startsWith('#')) ||
    (language !== 'Python' && trimmed.startsWith('//'))
  ) {
    return <span className="text-[#6b7280] italic">{line}</span>;
  }

  if (language === 'C' && trimmed.startsWith('#include')) {
    return <span className="text-rose-400">{line}</span>;
  }

  if (language === 'Python' && trimmed.startsWith('@')) {
    return <span className="text-amber-300">{line}</span>;
  }

  // Tokenize strings, f-strings/template parts, numbers, identifiers, and punctuation
  const tokenRegex =
    /(f?"(?:\\.|[^"\\])*"|f?'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

  const nodes: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  const kwSet = KEYWORDS[language];

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(
        <span key={`p-${lastIdx}`} className="text-[#94a3b8]">
          {line.slice(lastIdx, match.index)}
        </span>
      );
    }

    const token = match[0];
    const nextChar = line[tokenRegex.lastIndex];

    if (
      token.startsWith('"') ||
      token.startsWith("'") ||
      token.startsWith('`') ||
      token.startsWith('f"') ||
      token.startsWith("f'")
    ) {
      nodes.push(
        <span key={`s-${match.index}`} className="text-emerald-300">
          {token}
        </span>
      );
    } else if (/^\d+$/.test(token)) {
      nodes.push(
        <span key={`n-${match.index}`} className="text-amber-300">
          {token}
        </span>
      );
    } else if (kwSet.has(token)) {
      nodes.push(
        <span key={`k-${match.index}`} className="text-sky-400 font-medium">
          {token}
        </span>
      );
    } else if (nextChar === '(') {
      nodes.push(
        <span key={`fn-${match.index}`} className="text-indigo-300">
          {token}
        </span>
      );
    } else {
      nodes.push(
        <span key={`id-${match.index}`} className="text-[#e2e8f0]">
          {token}
        </span>
      );
    }

    lastIdx = tokenRegex.lastIndex;
  }

  if (lastIdx < line.length) {
    nodes.push(
      <span key={`tail-${lastIdx}`} className="text-[#94a3b8]">
        {line.slice(lastIdx)}
      </span>
    );
  }

  return nodes;
}
