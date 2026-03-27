import { useLayoutEffect, useRef } from 'react';
import type { Block } from '../types/block';

interface Props {
  as?: 'div' | 'code';
  block: Block;
  className: string;
  placeholder: string;
  style?: React.CSSProperties;
  onUpdate: (id: string, content: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect, query: string | null) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
  onFocus?: React.FocusEventHandler<HTMLElement>;
  onBlur?: React.FocusEventHandler<HTMLElement>;
}

export default function EditableBlock({
  as = 'div',
  block,
  className,
  placeholder,
  style,
  onUpdate,
  onKeyDown,
  onSlashMenu,
  registerRef,
  onFocus,
  onBlur,
}: Props) {
  const divRef = useRef<HTMLDivElement | null>(null);
  const codeRef = useRef<HTMLElement | null>(null);

  const localRef = as === 'code' ? codeRef : divRef;

  useLayoutEffect(() => {
    registerRef(block.id, localRef.current);
    return () => registerRef(block.id, null);
  }, [block.id, localRef, registerRef]);

  useLayoutEffect(() => {
    const el = localRef.current;
    if (!el) {
      return;
    }

    if (document.activeElement === el) {
      return;
    }

    if ((el.textContent ?? '') !== block.content) {
      el.textContent = block.content;
    }
  }, [block.content, localRef]);

  const sharedProps = {
    className,
    contentEditable: true,
    suppressContentEditableWarning: true,
    'data-block-id': block.id,
    'data-placeholder': placeholder,
    style,
    onInput: (e: React.FormEvent<HTMLElement>) => {
      const text = e.currentTarget.textContent ?? '';
      onUpdate(block.id, text);
      onSlashMenu(
        block.id,
        e.currentTarget.getBoundingClientRect(),
        text.startsWith('/') ? text.slice(1) : null,
      );
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => onKeyDown(e, block),
    onFocus,
    onBlur,
  };

  if (as === 'code') {
    return <code ref={codeRef} {...sharedProps} />;
  }

  return <div ref={divRef} {...sharedProps} />;
}
