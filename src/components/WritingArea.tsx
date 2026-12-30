import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Italic, List, ListOrdered, Redo2, Underline, Undo2 } from "lucide-react";
import type { ReactNode } from "react";
import type { DocumentData } from "./api";

const extensions = [StarterKit.configure({
  blockquote: false, code: false, codeBlock: false, horizontalRule: false,
  link: false, strike: false, trailingNode: false,
})];

const levels = [1, 2, 3, 4, 5, 6] as const;

function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      level: e.getAttributes("heading").level ?? 0,
      bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"),
      bullet: e.isActive("bulletList"), ordered: e.isActive("orderedList"),
      undo: e.can().undo(), redo: e.can().redo(),
    }),
  });
  const command = () => editor.chain().focus();
  const marks = [
    { label: "Bold", Icon: Bold, active: state.bold, run: () => command().toggleBold().run() },
    { label: "Italic", Icon: Italic, active: state.italic, run: () => command().toggleItalic().run() },
    { label: "Underline", Icon: Underline, active: state.underline, run: () => command().toggleUnderline().run() },
    { label: "Bulleted list", Icon: List, active: state.bullet, run: () => command().toggleBulletList().run() },
    { label: "Numbered list", Icon: ListOrdered, active: state.ordered, run: () => command().toggleOrderedList().run() },
  ];
  return <div role="group" aria-label="Formatting" className="format">
    <button className="icon" aria-label="Undo" title="Undo" disabled={!state.undo} onClick={() => command().undo().run()}><Undo2/></button>
    <button className="icon" aria-label="Redo" title="Redo" disabled={!state.redo} onClick={() => command().redo().run()}><Redo2/></button>
    <select aria-label="Text style" value={state.level} onChange={event => {
      const level = levels.find(n => n === Number(event.target.value));
      const chain = command();
      if (state.bullet || state.ordered) chain.clearNodes();
      if (level) chain.setHeading({ level }).run();
      else chain.setParagraph().run();
    }}>
      <option value="0">Paragraph</option>
      {levels.map(level => <option key={level} value={level}>Heading {level}</option>)}
    </select>
    {marks.map(({ label, Icon, active, run }) => <button key={label} className="icon"
      aria-label={label} title={label} aria-pressed={active} onMouseDown={e => e.preventDefault()} onClick={run}>
      <Icon/>
    </button>)}
  </div>;
}

export function WritingArea({ doc, editable, change, children }: {
  doc: DocumentData; editable: boolean; children: ReactNode;
  change: (next: Pick<DocumentData, "content">) => void;
}) {
  const editor = useEditor({
    extensions, content: doc.content, editable, immediatelyRender: false,
    editorProps: { attributes: {
      role: "textbox", "aria-label": "Document content", "aria-multiline": "true",
      "aria-readonly": String(!editable),
    } },
    onUpdate: ({ editor }) => { if (editable) change({ content: editor.getJSON() }); },
  });

  return <main className="writing" onKeyDown={event => {
    if (event.target instanceof HTMLInputElement && event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      editor?.commands.focus("start");
    }
  }}>
    {editable && editor && <Toolbar editor={editor}/>}
    <article className="sheet">
      {children}
      {editor ? <EditorContent editor={editor} className={editor.isEmpty && editable ? "blank" : ""}/>
        : <p role="status">Loading editor…</p>}
    </article>
  </main>;
}
