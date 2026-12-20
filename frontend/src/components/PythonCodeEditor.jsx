import CodeMirror from '@uiw/react-codemirror'
import { python } from '@codemirror/lang-python'
import { oneDark } from '@codemirror/theme-one-dark'

export default function PythonCodeEditor({ value, editable, onChange }) {
  return (
    <CodeMirror
      value={value}
      height="260px"
      maxWidth="100%"
      extensions={[python()]}
      theme={oneDark}
      basicSetup={{
        lineNumbers: true,
        highlightActiveLine: true,
        bracketMatching: true,
        foldGutter: false,
        highlightSelectionMatches: false,
      }}
      editable={editable}
      aria-label="Python code editor"
      onChange={onChange}
    />
  )
}
