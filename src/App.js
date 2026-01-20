import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  signInWithCustomToken,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  addDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  Calendar,
  Search,
  Save,
  Trash2,
  Plus,
  Clock,
  ChevronLeft,
  ChevronRight,
  FileText,
  Tag,
  X,
  Palette,
} from 'lucide-react';

// --- Firebase Initialization ---
const firebaseConfig = JSON.parse(__firebase_config);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

// --- Constants & Helpers ---
const TAG_COLORS = {
  blue: 'bg-blue-100 text-blue-700 border-blue-200',
  green: 'bg-green-100 text-green-700 border-green-200',
  red: 'bg-red-100 text-red-700 border-red-200',
  yellow: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  purple: 'bg-purple-100 text-purple-700 border-purple-200',
  pink: 'bg-pink-100 text-pink-700 border-pink-200',
  gray: 'bg-gray-100 text-gray-700 border-gray-200',
  indigo: 'bg-indigo-100 text-indigo-700 border-indigo-200',
};

export default function App() {
  const [user, setUser] = useState(null);
  const [notes, setNotes] = useState([]);
  const [availableTags, setAvailableTags] = useState([]);
  const [loading, setLoading] = useState(true);

  // Date State
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });

  // Editor State
  const [newNoteText, setNewNoteText] = useState('');
  const [selectedNoteTags, setSelectedNoteTags] = useState([]); // Array of tag objects
  const [isTagMenuOpen, setIsTagMenuOpen] = useState(false);

  // Tag Creation State
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState('blue');

  // Search State
  const [searchQuery, setSearchQuery] = useState('');

  // Refs for click outside
  const tagMenuRef = useRef(null);

  // --- Auth & Data Fetching ---

  useEffect(() => {
    const initAuth = async () => {
      try {
        if (
          typeof __initial_auth_token !== 'undefined' &&
          __initial_auth_token
        ) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (error) {
        console.error('Auth error:', error);
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  // Fetch Notes
  useEffect(() => {
    if (!user) return;

    const notesCollectionRef = collection(
      db,
      'artifacts',
      appId,
      'users',
      user.uid,
      'notes'
    );
    const q = query(notesCollectionRef);

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const fetchedNotes = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        fetchedNotes.sort((a, b) => {
          const tA = a.createdAt?.seconds || 0;
          const tB = b.createdAt?.seconds || 0;
          return tB - tA;
        });

        setNotes(fetchedNotes);
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching notes:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // Fetch Available Tags
  useEffect(() => {
    if (!user) return;
    const tagsCollectionRef = collection(
      db,
      'artifacts',
      appId,
      'users',
      user.uid,
      'tags'
    );
    const q = query(tagsCollectionRef, orderBy('createdAt', 'asc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const tags = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setAvailableTags(tags);
      },
      (error) => {
        console.error('Error fetching tags:', error);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // Handle click outside tag menu
  useEffect(() => {
    function handleClickOutside(event) {
      if (tagMenuRef.current && !tagMenuRef.current.contains(event.target)) {
        setIsTagMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [tagMenuRef]);

  // --- Logic ---

  const displayNotes = useMemo(() => {
    if (searchQuery.trim()) {
      return notes.filter(
        (note) =>
          note.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (note.tags &&
            note.tags.some((tag) =>
              tag.label.toLowerCase().includes(searchQuery.toLowerCase())
            ))
      );
    } else {
      return notes.filter((note) => note.date === selectedDate);
    }
  }, [notes, selectedDate, searchQuery]);

  const handleAddNote = async () => {
    if (!newNoteText.trim() || !user) return;

    try {
      await addDoc(
        collection(db, 'artifacts', appId, 'users', user.uid, 'notes'),
        {
          text: newNoteText,
          date: selectedDate,
          tags: selectedNoteTags, // Save the tags with the note
          createdAt: serverTimestamp(),
          searchKeywords: newNoteText.toLowerCase().split(' '),
        }
      );
      setNewNoteText('');
      setSelectedNoteTags([]); // Reset selected tags
    } catch (error) {
      console.error('Error adding note:', error);
    }
  };

  const handleDeleteNote = async (noteId) => {
    if (!user) return;
    try {
      await deleteDoc(
        doc(db, 'artifacts', appId, 'users', user.uid, 'notes', noteId)
      );
    } catch (error) {
      console.error('Error deleting note:', error);
    }
  };

  const handleCreateTag = async () => {
    if (!newTagName.trim() || !user) return;
    try {
      await addDoc(
        collection(db, 'artifacts', appId, 'users', user.uid, 'tags'),
        {
          label: newTagName.trim(),
          color: newTagColor,
          createdAt: serverTimestamp(),
        }
      );
      setNewTagName('');
      setNewTagColor('blue');
    } catch (error) {
      console.error('Error creating tag:', error);
    }
  };

  const toggleTagSelection = (tag) => {
    setSelectedNoteTags((prev) => {
      const exists = prev.find((t) => t.id === tag.id);
      if (exists) {
        return prev.filter((t) => t.id !== tag.id);
      } else {
        return [...prev, tag];
      }
    });
  };

  const deleteCustomTag = async (e, tagId) => {
    e.stopPropagation();
    if (!user) return;
    try {
      await deleteDoc(
        doc(db, 'artifacts', appId, 'users', user.uid, 'tags', tagId)
      );
      // Also remove from current selection if present
      setSelectedNoteTags((prev) => prev.filter((t) => t.id !== tagId));
    } catch (err) {
      console.error('Error deleting tag definition', err);
    }
  };

  const changeDate = (days) => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() + days);
    setSelectedDate(current.toISOString().split('T')[0]);
    setSearchQuery('');
  };

  const formatDateLabel = (dateString) => {
    const date = new Date(dateString);
    const options = {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    };
    return date.toLocaleDateString('zh-CN', options);
  };

  // --- UI Components ---

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50 text-gray-500">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mr-2"></div>
        加载笔记中...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 font-sans text-gray-800 flex flex-col md:flex-row">
      {/* Sidebar / Topbar */}
      <aside className="w-full md:w-80 bg-white border-r border-gray-200 flex flex-col shadow-sm z-10 md:h-screen sticky top-0 md:static">
        <div className="p-6 border-b border-gray-100">
          <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <FileText className="w-6 h-6 text-blue-600" />
            每日记事
          </h1>
          <p className="text-xs text-gray-400 mt-1">记录生活的点滴</p>
        </div>

        {/* Search */}
        <div className="p-4 pb-0">
          <div className="relative group">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
            <input
              type="text"
              placeholder="搜索内容或标签..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
            />
          </div>
        </div>

        {/* Calendar */}
        <div className="p-4 flex-1 overflow-y-auto hidden md:block">
          {!searchQuery ? (
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={() => changeDate(-1)}
                  className="p-1 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <ChevronLeft className="w-5 h-5 text-gray-500" />
                </button>
                <span className="font-semibold text-gray-700">
                  {new Date(selectedDate).toLocaleDateString('zh-CN', {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
                <button
                  onClick={() => changeDate(1)}
                  className="p-1 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <ChevronRight className="w-5 h-5 text-gray-500" />
                </button>
              </div>

              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setSearchQuery('');
                }}
                className="w-full p-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />

              <button
                onClick={() => {
                  setSelectedDate(new Date().toISOString().split('T')[0]);
                  setSearchQuery('');
                }}
                className="mt-4 w-full py-2 bg-blue-50 text-blue-600 text-sm font-medium rounded-lg hover:bg-blue-100 transition-colors"
              >
                回到今天
              </button>
            </div>
          ) : (
            <div className="text-sm text-gray-500 px-2">
              正在搜索:{' '}
              <span className="text-blue-600 font-medium">{searchQuery}</span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        {/* Header */}
        <header className="px-6 py-4 bg-white/80 backdrop-blur border-b border-gray-200 flex justify-between items-center z-10 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-800">
              {searchQuery ? '搜索结果' : formatDateLabel(selectedDate)}
            </h2>
            <p className="text-sm text-gray-500">
              {searchQuery
                ? `找到 ${displayNotes.length} 条相关记录`
                : `${displayNotes.length} 条笔记`}
            </p>
          </div>
        </header>

        {/* Notes List */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-4 bg-gray-50/50 pb-40">
          {displayNotes.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400">
              <div className="bg-white p-4 rounded-full shadow-sm mb-4">
                {searchQuery ? (
                  <Search className="w-8 h-8 opacity-50" />
                ) : (
                  <FileText className="w-8 h-8 opacity-50" />
                )}
              </div>
              <p>
                {searchQuery
                  ? '没有找到匹配的笔记'
                  : '今天还没有记录，写点什么吧...'}
              </p>
            </div>
          ) : (
            displayNotes.map((note) => (
              <div
                key={note.id}
                className="group bg-white p-5 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all animate-fadeIn relative"
              >
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1">
                    {/* Tags Display on Note */}
                    <div className="flex flex-wrap gap-2 mb-2">
                      {/* Date Badge (Only in Search) */}
                      {searchQuery && (
                        <div className="text-[10px] font-semibold text-gray-500 bg-gray-100 px-2 py-1 rounded-md flex items-center gap-1 border border-gray-200">
                          <Calendar className="w-3 h-3" />
                          {note.date}
                        </div>
                      )}
                      {/* Custom Tags */}
                      {note.tags &&
                        note.tags.map((tag) => (
                          <span
                            key={tag.id}
                            className={`text-[10px] px-2 py-1 rounded-full border flex items-center gap-1 font-medium ${
                              TAG_COLORS[tag.color] || TAG_COLORS.blue
                            }`}
                          >
                            {tag.label}
                          </span>
                        ))}
                    </div>

                    <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap">
                      {note.text}
                    </div>
                  </div>

                  <button
                    onClick={() => handleDeleteNote(note.id)}
                    className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-500 transition-all p-1"
                    title="删除"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-end">
                  <div className="text-[10px] text-gray-300 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {note.createdAt?.seconds
                      ? new Date(
                          note.createdAt.seconds * 1000
                        ).toLocaleTimeString('zh-CN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '刚刚'}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Input Area */}
        {!searchQuery && (
          <div className="absolute bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-[-10px_-10px_30px_rgba(0,0,0,0.05)] z-20">
            {/* Tag Selection Bar (Visible when creating note) */}
            <div className="px-4 pt-3 flex items-center gap-2">
              {/* Selected Tags List (Scrollable) */}
              <div className="flex-1 flex items-center gap-2 overflow-x-auto no-scrollbar">
                {selectedNoteTags.length > 0 && (
                  <div className="flex items-center gap-2 mr-2">
                    {selectedNoteTags.map((tag) => (
                      <span
                        key={tag.id}
                        className={`text-xs px-2 py-1 rounded-full flex items-center gap-1 border whitespace-nowrap ${
                          TAG_COLORS[tag.color]
                        }`}
                      >
                        {tag.label}
                        <button
                          onClick={() => toggleTagSelection(tag)}
                          className="hover:text-red-600"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Tag Button & Menu (Fixed, not scrollable to avoid clipping) */}
              <div className="relative shrink-0" ref={tagMenuRef}>
                <button
                  onClick={() => setIsTagMenuOpen(!isTagMenuOpen)}
                  className={`text-xs px-3 py-1.5 rounded-full border transition-colors flex items-center gap-1.5 font-medium ${
                    isTagMenuOpen
                      ? 'bg-blue-50 text-blue-600 border-blue-200'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  <Tag className="w-3 h-3" />
                  {selectedNoteTags.length === 0 ? '添加标签' : '管理标签'}
                </button>

                {/* Tag Selection Popup */}
                {isTagMenuOpen && (
                  <div className="absolute bottom-full right-0 mb-2 w-64 bg-white rounded-xl shadow-xl border border-gray-100 p-3 animate-fadeIn z-50">
                    <div className="text-xs font-semibold text-gray-400 mb-2 px-1">
                      选择标签
                    </div>

                    <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto mb-3">
                      {availableTags.length === 0 ? (
                        <div className="text-xs text-gray-400 italic px-1">
                          暂无标签，请新建
                        </div>
                      ) : (
                        availableTags.map((tag) => {
                          const isSelected = selectedNoteTags.some(
                            (t) => t.id === tag.id
                          );
                          return (
                            <button
                              key={tag.id}
                              onClick={() => toggleTagSelection(tag)}
                              className={`text-xs px-2 py-1 rounded-md border transition-all flex items-center gap-1 group ${
                                isSelected
                                  ? TAG_COLORS[tag.color]
                                  : 'bg-white text-gray-600 border-gray-200 hover:border-blue-300'
                              }`}
                            >
                              {tag.label}
                              {/* Hover to delete tag definition */}
                              <span
                                onClick={(e) => deleteCustomTag(e, tag.id)}
                                className="w-0 overflow-hidden group-hover:w-3 transition-all text-red-400 hover:text-red-600 ml-0.5"
                              >
                                <X className="w-3 h-3" />
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>

                    <div className="border-t border-gray-100 pt-2">
                      <div className="text-xs font-semibold text-gray-400 mb-2 px-1">
                        新建标签
                      </div>
                      <div className="flex gap-2 mb-2">
                        <input
                          value={newTagName}
                          onChange={(e) => setNewTagName(e.target.value)}
                          placeholder="标签名称"
                          className="flex-1 text-xs p-1.5 border border-gray-200 rounded outline-none focus:border-blue-400"
                          maxLength={8}
                        />
                        <button
                          onClick={handleCreateTag}
                          disabled={!newTagName.trim()}
                          className="bg-blue-600 text-white p-1.5 rounded hover:bg-blue-700 disabled:opacity-50"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      {/* Color Picker */}
                      <div className="flex justify-between px-1">
                        {Object.keys(TAG_COLORS).map((color) => (
                          <button
                            key={color}
                            onClick={() => setNewTagColor(color)}
                            className={`w-4 h-4 rounded-full border ${
                              TAG_COLORS[color].split(' ')[0]
                            } ${
                              newTagColor === color
                                ? 'ring-2 ring-offset-1 ring-gray-400'
                                : ''
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="max-w-4xl mx-auto relative p-4 md:p-6 pt-2">
              <textarea
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
                placeholder="在此输入今日记事..."
                className="w-full h-24 p-4 pr-14 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-none transition-all placeholder:text-gray-400"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleAddNote();
                  }
                }}
              />
              <button
                onClick={handleAddNote}
                disabled={!newNoteText.trim()}
                className={`absolute bottom-8 right-8 p-2 rounded-lg transition-all ${
                  newNoteText.trim()
                    ? 'bg-blue-600 text-white shadow-lg hover:bg-blue-700 hover:scale-105'
                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                }`}
              >
                <Save className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </main>

      <style jsx global>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(5px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.2s ease-out forwards;
        }
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
}