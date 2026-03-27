import { useState, useRef, useEffect } from 'react';
import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import python from 'highlight.js/lib/languages/python';
import css from 'highlight.js/lib/languages/css';
import xml from 'highlight.js/lib/languages/xml';
import json from 'highlight.js/lib/languages/json';
import bash from 'highlight.js/lib/languages/bash';
import 'highlight.js/styles/github.css';
import type { Block } from '../types/block';

hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('python', python);
hljs.registerLanguage('css', css);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('json', json);
hljs.registerLanguage('bash', bash);

interface Props {
  block: Block;
  onUpdate: (id: string, content: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect, query: string | null) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
}

export default function CodeBlock({ block, onUpdate, onKeyDown, onSlashMenu, registerRef }: Props) {
  const [copied, setCopied] = useState(false);
  const [focused, setFocused] = useState(false);
  const codeRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!focused && codeRef.current) {
      const highlighted = hljs.highlightAuto(block.content).value;
      codeRef.current.innerHTML = highlighted || '';
    }
  }, [focused, block.content]);

  const handleInput = (e: React.FormEvent<HTMLElement>) => {
    const text = e.currentTarget.textContent ?? '';
    onUpdate(block.id, text);
    onSlashMenu(block.id, e.currentTarget.getBoundingClientRect(), text.startsWith('/') ? text.slice(1) : null);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(block.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleFocus = () => {
    setFocused(true);
    if (codeRef.current) {
      codeRef.current.textContent = block.content;
    }
  };

  const handleBlur = () => {
    setFocused(false);
  };

  return (
    <div className="block-code-wrapper">
      <button className="block-code-copy" onClick={handleCopy}>
        {copied ? 'Copied!' : 'Copy'}
      </button>
      <pre className="block-code">
        <code
          ref={(el) => {
            codeRef.current = el;
            registerRef(block.id, el);
          }}
          className="block-content"
          contentEditable
          suppressContentEditableWarning
          data-block-id={block.id}
          onInput={handleInput}
          onKeyDown={(e) => onKeyDown(e, block)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          data-placeholder="Code..."
        >
          {block.content}
        </code>
      </pre>
    </div>
  );
}
