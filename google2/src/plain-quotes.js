// Keep quotation marks compatible with plain-text school-record entry.
// Prime marks (U+2032/U+2033), backticks and mathematical symbols are intentional.
(() => {
  if (window.RecordPlainQuotes) return;
  const normalize = value => String(value ?? '')
    .replace(/[！-～]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[　\u00a0\u202f]/g, ' ')
    .replace(/[、﹐]/g, ',').replace(/[。﹒]/g, '.')
    .replace(/[\u2018\u2019\u201a\u201b\uff07]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f\uff02]/g, '"');
  window.RecordPlainQuotes = Object.freeze({ normalize });
  const composing = new WeakSet();
  const editable = node => node instanceof HTMLTextAreaElement ||
    (node instanceof HTMLInputElement && ['text', 'search'].includes(node.type));
  function insertPlainText(node, text) {
    if (node === document.activeElement && typeof document.execCommand === 'function') {
      try { if (document.execCommand('insertText', false, text)) return; } catch {}
    }
    node.setRangeText(text, node.selectionStart, node.selectionEnd, 'end');
    node.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function normalizeInput(node) {
    if (!editable(node)) return false;
    const value = normalize(node.value);
    if (value === node.value) return false;
    const { selectionStart, selectionEnd, selectionDirection, scrollTop, scrollLeft } = node;
    // Native replacement preserves the browser undo stack; use value only for
    // nonfocused/programmatic fields or engines without insertText support.
    let inserted = false;
    if (node === document.activeElement && !node.readOnly && !node.disabled && typeof document.execCommand === 'function') {
      node.setSelectionRange(0, node.value.length);
      try { inserted = document.execCommand('insertText', false, value); } catch {}
    }
    if (!inserted) node.value = value;
    if (selectionStart !== null) node.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
    node.scrollTop = scrollTop;
    node.scrollLeft = scrollLeft;
    return true;
  }
  // Normalize before native insertion when possible, so one undo restores the
  // text before a paste rather than undoing an extra value assignment.
  document.addEventListener('paste', event => {
    const node = event.target;
    if (!editable(node) || node.readOnly || node.disabled || !event.cancelable || composing.has(node) || !event.clipboardData) return;
    const text = event.clipboardData.getData('text/plain'), plain = normalize(text);
    if (plain === text) return;
    event.preventDefault();
    insertPlainText(node, plain);
  }, true);
  document.addEventListener('beforeinput', event => {
    const node = event.target;
    if (!editable(node) || node.readOnly || node.disabled || !event.cancelable || event.isComposing || composing.has(node) ||
        event.inputType !== 'insertText' || typeof event.data !== 'string') return;
    const plain = normalize(event.data);
    if (plain === event.data) return;
    event.preventDefault();
    insertPlainText(node, plain);
  }, true);
  // Capture runs before each editor stores its value or calculates byte counts.
  document.addEventListener('input', event => {
    if (!event.isComposing && !composing.has(event.target) && !['historyUndo', 'historyRedo'].includes(event.inputType)) normalizeInput(event.target);
  }, true);
  document.addEventListener('compositionstart', event => composing.add(event.target), true);
  document.addEventListener('compositionend', event => {
    composing.delete(event.target);
    if (normalizeInput(event.target)) event.target.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);
  // Keyboard/context-menu copy also handles previously saved curved quotes.
  document.addEventListener('copy', event => {
    if (!event.clipboardData || event.defaultPrevented) return;
    const active = document.activeElement;
    const text = editable(active) && active.selectionStart !== active.selectionEnd
      ? active.value.slice(active.selectionStart, active.selectionEnd)
      : window.getSelection()?.toString() || '';
    const plain = normalize(text);
    if (plain === text) return;
    event.clipboardData.setData('text/plain', plain);
    event.preventDefault();
  }, true);
})();
