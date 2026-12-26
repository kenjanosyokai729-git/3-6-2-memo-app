import { useEffect, useState } from 'react'
import './App.css'

const CATEGORIES = ['仕事', '個人', 'アイデア']
const ALL = 'すべて'
const STORAGE_KEY = 'memos'

const BROKEN_MESSAGE =
  '保存されていたメモを読めませんでした。次に保存するとき、元のデータを消さずに別の名前で残します。'
const SAVE_ERROR_MESSAGE =
  '保存できませんでした。変更は反映していません。ブラウザの空き容量や設定を確かめてください。'

// 保存されている文字列をメモに直す。読めない形なら null
const parseMemos = (raw) => {
  if (raw === null) return []
  try {
    const saved = JSON.parse(raw)
    if (!Array.isArray(saved)) return null
    return saved.map((memo) => ({ ...memo, createdAt: new Date(memo.createdAt) }))
  } catch {
    return null
  }
}

const loadMemos = () => {
  try {
    const memos = parseMemos(localStorage.getItem(STORAGE_KEY))
    return memos ? { memos, error: '' } : { memos: [], error: BROKEN_MESSAGE }
  } catch {
    return { memos: [], error: SAVE_ERROR_MESSAGE }
  }
}

// 保存されている最新のメモに change を当てて保存する。
// 画面が持つ古い一覧で上書きすると、別のタブで足したメモが消えるため、毎回読み直す。
// 保存できなければ例外を投げ、保存済みの内容は変えない。
const saveChange = (change) => {
  const raw = localStorage.getItem(STORAGE_KEY)
  const current = parseMemos(raw)
  if (!current) localStorage.setItem(`${STORAGE_KEY}-broken-${Date.now()}`, raw)
  const next = change(current ?? [])
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  return next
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
  const [{ memos, error }, setStored] = useState(loadMemos)
  const [editingId, setEditingId] = useState(null)
  const [editText, setEditText] = useState('')

  // 別のタブで保存されたら、この画面にも取り込む（key が null なのは全部消されたとき）
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY || e.key === null) setStored(loadMemos())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // 保存できてから画面を変える。保存できたかどうかを返す
  const update = (change) => {
    try {
      setStored({ memos: saveChange(change), error: '' })
      return true
    } catch {
      setStored((prev) => ({ ...prev, error: SAVE_ERROR_MESSAGE }))
      return false
    }
  }

  const handleAdd = (e) => {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed) return
    const saved = update((prev) => [
      {
        id: crypto.randomUUID(),
        text: trimmed,
        category,
        createdAt: new Date(),
      },
      ...prev,
    ])
    if (saved) setText('')
  }

  const handleDelete = (id) => {
    const saved = update((prev) => prev.filter((memo) => memo.id !== id))
    if (saved && editingId === id) setEditingId(null)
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
    const saved = update((prev) =>
      prev.map((memo) =>
        memo.id === editingId ? { ...memo, text: trimmed } : memo,
      ),
    )
    if (saved) setEditingId(null)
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

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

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
