/* Blocks copy, cut, paste, drag-and-drop and the right-click menu in a Monaco editor, so students
   type their own code. `onBlocked` is called (at most every few seconds) when a paste or drop
   was stopped, so the page can tell the student why nothing happened. */
export const lockEditorClipboard = (editor: any, monaco: any, onBlocked?: () => void) => {
  let last = 0
  const notify = () => {
    if (!onBlocked || Date.now() - last < 4000) return
    last = Date.now()
    onBlocked()
  }

  // Capture phase on the container: runs before Monaco's own handlers on its hidden textarea
  const block = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
    if (event.type === 'paste' || event.type === 'drop') notify()
  }
  const domNode = editor.getContainerDomNode?.() || editor.getDomNode?.()
  if (domNode) {
    ;['copy', 'cut', 'paste', 'drop', 'contextmenu'].forEach(type => domNode.addEventListener(type, block, true))
  }

  // Ctrl/Cmd + C / V / X / A, Shift+Insert (paste), Ctrl+Insert (copy), Shift+Delete (cut)
  editor.onKeyDown((e: any) => {
    const key = e.browserEvent?.key?.toLowerCase?.()
    const ctrl = e.ctrlKey || e.metaKey
    if ((ctrl && ['c', 'v', 'x', 'a'].includes(key)) || (e.shiftKey && key === 'insert') || (ctrl && key === 'insert') || (e.shiftKey && key === 'delete')) {
      e.preventDefault()
      e.stopPropagation()
      if (key === 'v' || (e.shiftKey && key === 'insert')) notify()
    }
  })
  if (monaco?.KeyMod && monaco?.KeyCode) {
    const K = monaco.KeyCode
    ;[K.KeyC ?? K.KEY_C, K.KeyV ?? K.KEY_V, K.KeyX ?? K.KEY_X, K.KeyA ?? K.KEY_A]
      .filter((k: any) => k !== undefined)
      .forEach((keyCode: number) => editor.addCommand(monaco.KeyMod.CtrlCmd | keyCode, () => null))
  }

  // Last line of defence (e.g. the browser's Edit → Paste menu): undo anything that still gets pasted
  editor.onDidPaste?.(() => { editor.trigger('block-paste', 'undo', null); notify() })
}

/** Editor options that go with the lock. */
export const LOCKED_EDITOR_OPTIONS = {
  contextmenu: false,
  dragAndDrop: false,
  dropIntoEditor: { enabled: false },
  emptySelectionClipboard: false,
}
