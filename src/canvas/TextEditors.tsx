import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { TextElement } from '../types/poster';
import type { layoutText } from '../text/layoutText';
import { QUICK_LAO_SNIPPETS } from '../utils/laoText';
import { typographyStyle } from './typographyStyle';

interface EditProps {
  element: TextElement;
  onChange: (value: string) => void;
  onClose: () => void;
  onCancel: () => void;
}

function editorKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>, props: EditProps) {
  if (event.nativeEvent.isComposing) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    props.onCancel();
  } else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    event.stopPropagation();
    props.onClose();
  }
}

export function InlineTextEditor(props: EditProps & { layout: ReturnType<typeof layoutText> }) {
  const { element, layout, onChange, onClose } = props;
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.select();
  }, []);
  return <textarea
    ref={ref}
    aria-label={element.name}
    className="poster-inline-textarea"
    data-editor-only="true"
    data-poster-text-editor={element.id}
    lang="lo"
    value={element.text}
    style={{
      ...typographyStyle(element, layout),
      caretColor: element.color, textAlign: element.textAlign,
      padding: layout.top + 'px ' + layout.style.paddingX + 'px 0',
    }}
    onChange={(event) => onChange(event.target.value)}
    onBlur={onClose}
    onKeyDown={(event) => editorKeyDown(event, props)}
  />;
}

export function MobileTextSheet(props: EditProps) {
  const { element, onChange, onClose } = props;
  const input = useRef<HTMLTextAreaElement>(null);
  const [keyboardInset, setKeyboardInset] = useState(0);

  useLayoutEffect(() => {
    const visualViewport = window.visualViewport;
    const fit = () => {
      const visibleBottom = visualViewport ? visualViewport.height + visualViewport.offsetTop : window.innerHeight;
      setKeyboardInset(Math.max(0, window.innerHeight - visibleBottom));
    };
    visualViewport?.addEventListener('resize', fit);
    visualViewport?.addEventListener('scroll', fit);
    fit();
    input.current?.focus({ preventScroll: true });
    return () => {
      visualViewport?.removeEventListener('resize', fit);
      visualViewport?.removeEventListener('scroll', fit);
    };
  }, []);

  function insert(snippet: string) {
    const field = input.current;
    if (!field) return;
    const { selectionStart: start, selectionEnd: end, value } = field;
    const before = value.slice(0, start);
    const after = value.slice(end);
    const prefix = before && !/\s$/u.test(before) ? ' ' : '';
    const suffix = after && !/^\s/u.test(after) ? ' ' : '';
    const replacement = prefix + snippet + suffix;
    field.setRangeText(replacement, start, end, 'end');
    onChange(field.value);
    field.focus({ preventScroll: true });
  }

  return createPortal(<section
    role="dialog" aria-label="ແກ້ຂໍ້ຄວາມ" data-editor-only="true" lang="lo"
    className="poster-text-sheet" style={{ bottom: keyboardInset }}
  >
    <div className="poster-text-sheet-heading">
      <strong>ແກ້ຂໍ້ຄວາມ</strong>
      <button type="button" onClick={onClose}>ສຳເລັດ</button>
    </div>
    <textarea
      ref={input}
      aria-label={element.name}
      data-poster-text-editor={element.id}
      value={element.text}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => editorKeyDown(event, props)}
    />
    <div className="poster-text-snippets" aria-label="ຂໍ້ຄວາມໃຊ້ເລື້ອຍ">
      {QUICK_LAO_SNIPPETS.map((snippet) => <button
        type="button" key={snippet} onPointerDown={(event) => event.preventDefault()} onClick={() => insert(snippet)}
      >{snippet}</button>)}
    </div>
  </section>, document.body);
}
