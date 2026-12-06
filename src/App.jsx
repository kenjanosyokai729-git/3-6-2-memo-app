import { useState } from 'react'
import './App.css'

const formatDateTime = (date) =>
  new Intl.DateTimeFormat('ja-JP', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)

function App() {
  const [text, setText] = useState('')
  const [memos, setMemos] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [editText, setEditText] = useState('')

  const handleAdd = (e) => {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed) return
    setMemos((prev) => [
      { id: crypto.randomUUID(), text: trimmed, createdAt: new Date() },
      ...prev,
    ])
    setText('')
  }

  const handleDelete = (id) => {
    setMemos((prev) => prev.filter((memo) => memo.id !== id))
    if (editingId === id) setEditingId(null)
  }

  const startEdit = (memo) => {
    setEditingId(memo.id)
    setEditText(memo.text)
  }

  const cancelEdit = () => setEditingId(null)

  const handleSave = (e) => {
    e.preventDefault()
    const trimmed = editText.trim()
    if (!trimmed) return
    setMemos((prev) =>
      prev.map((memo) =>
        memo.id === editingId ? { ...memo, text: trimmed } : memo,
      ),
    )
    setEditingId(null)
  }

  return (
    <main className="app">
      <h1>メモアプリ</h1>

      <form className="memo-form" onSubmit={handleAdd}>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="メモを入力"
          aria-label="メモ"
        />
        <button type="submit" disabled={!text.trim()}>
          追加
        </button>
      </form>

      <ul className="memo-list">
        {memos.map((memo) => (
          <li key={memo.id} className="memo-item">
            {editingId === memo.id ? (
              <form className="memo-form" onSubmit={handleSave}>
                <input
                  type="text"
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  aria-label="メモを編集"
                  autoFocus
                />
                <button type="submit" disabled={!editText.trim()}>
                  保存
                </button>
                <button type="button" onClick={cancelEdit}>
                  キャンセル
                </button>
              </form>
            ) : (
              <>
                <p className="memo-text">{memo.text}</p>
                <div className="memo-footer">
                  <time
                    className="memo-date"
                    dateTime={memo.createdAt.toISOString()}
                  >
                    {formatDateTime(memo.createdAt)}
                  </time>
                  <div className="memo-actions">
                    <button type="button" onClick={() => startEdit(memo)}>
                      編集
                    </button>
                    <button type="button" onClick={() => handleDelete(memo.id)}>
                      削除
                    </button>
                  </div>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </main>
  )
}

export default App
