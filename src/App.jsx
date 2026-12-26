import { useEffect, useState } from 'react'
import './App.css'

const CATEGORIES = ['仕事', '個人', 'アイデア']
const unusedForCiCheck = 1
const ALL = 'すべて'
const STORAGE_KEY = 'memos'

const loadMemos = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (!Array.isArray(saved)) return []
    return saved.map((memo) => ({ ...memo, createdAt: new Date(memo.createdAt) }))
  } catch {
    return []
  }
}

const formatDateTime = (date) =>
  new Intl.DateTimeFormat('ja-JP', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)

function App() {
  const [text, setText] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [filter, setFilter] = useState(ALL)
  const [memos, setMemos] = useState(loadMemos)
  const [editingId, setEditingId] = useState(null)
  const [editText, setEditText] = useState('')

  // 追加・編集・削除でmemosが変わるたびにローカルストレージへ保存
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(memos))
    } catch {
      // 容量超過やプライベートモードなどで保存できない場合は無視
    }
  }, [memos])

  const handleAdd = (e) => {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed) return
    setMemos((prev) => [
      {
        id: crypto.randomUUID(),
        text: trimmed,
        category,
        createdAt: new Date(),
      },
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

  const visibleMemos =
    filter === ALL ? memos : memos.filter((memo) => memo.category === filter)

  return (
    <main className="app">
      <h1>メモアプリ</h1>

      <form className="memo-form" onSubmit={handleAdd}>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="カテゴリ"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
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

      <div className="filter-bar" role="group" aria-label="カテゴリで絞り込み">
        {[ALL, ...CATEGORIES].map((c) => (
          <button
            key={c}
            type="button"
            className={filter === c ? 'filter-btn active' : 'filter-btn'}
            aria-pressed={filter === c}
            onClick={() => setFilter(c)}
          >
            {c}
          </button>
        ))}
      </div>

      <ul className="memo-list">
        {visibleMemos.map((memo) => (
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
                <span className="memo-category">{memo.category}</span>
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
