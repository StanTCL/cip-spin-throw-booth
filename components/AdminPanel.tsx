import React, { useState, useRef, useEffect, useMemo } from 'react';
import { X, Save, Plus, Music, HelpCircle, LayoutGrid, Settings, Image as ImageIcon, CheckCircle2, Check, Eye, Search, Video, UploadCloud, Sun, Palette, Download, FileJson, Play, Settings2, Link as LinkIcon, RotateCcw, Trash, Trash2 } from 'lucide-react';
import { GameContent, Question, QuestionType, Segment } from '../types';
import QuestionModal from './QuestionModal';

// --- Constants & Helpers ---

import { AUTO_COLORS } from '../lib/segments';

const generateId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;

const downloadJson = (data: any, filename: string) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const normaliseImportedQuestions = (raw: any[]): Question[] => {
  const used = new Set<string>();

  return raw.map((q, idx) => {
    let id =
      typeof q.id === "string" && q.id.trim()
        ? q.id.trim()
        : generateId("q_imp");

    while (used.has(id)) {
      id = `${id}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
    }
    used.add(id);

    return {
      id,
      type: q.type === QuestionType.TEXT ? QuestionType.TEXT : QuestionType.MCQ,
      text: String(q.text ?? ""),
      options: Array.isArray(q.options) ? q.options.map(String) : ["Option A", "Option B"],
      answer: q.answer ?? "",
      explanation: String(q.explanation ?? ""),
      imageUrl: q.imageUrl || undefined,
      imagePosition: q.imagePosition || { x: 50, y: 50 }
    };
  });
};

interface AdminPanelProps {
  content: GameContent;
  onUpdate: (content: GameContent) => void;
  onClose: () => void;
}

const AdminPanel: React.FC<AdminPanelProps> = ({ content, onUpdate, onClose }) => {
  // --- State ---
  const [activeTab, setActiveTab] = useState<'questions' | 'segments' | 'media'>('questions');
  const [editingContent, setEditingContent] = useState<GameContent>(() => JSON.parse(JSON.stringify(content)));
  const [isDirty, setIsDirty] = useState(false);
  const [showSuccess, setShowSuccess] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [previewQuestion, setPreviewQuestion] = useState<Question | null>(null);

  // --- Refs ---
  const musicInputRef = useRef<HTMLInputElement>(null);
  const bgInputRef = useRef<HTMLInputElement>(null);
  const questionsInputRef = useRef<HTMLInputElement>(null);
  const settingsInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (showSuccess) {
      const timer = setTimeout(() => setShowSuccess(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [showSuccess]);

  // Sync internal preview when editing main content
  useEffect(() => {
    if (previewQuestion) {
      const current = editingContent.questions.find(q => q.id === previewQuestion.id);
      if (current) setPreviewQuestion(current);
    }
  }, [editingContent.questions]);

  // ==================================================================================
  // CORE LOGIC HANDLERS
  // ==================================================================================

  const handleSaveGlobal = () => {
    onUpdate(editingContent);
    setIsDirty(false);
    setShowSuccess("System Updated Successfully!");
  };

  const handleAddQuestion = () => {
    const newQuestionId = generateId('q');
    
    const newQuestion: Question = {
      id: newQuestionId,
      type: QuestionType.MCQ,
      text: "New Question Title",
      options: ["Option A", "Option B", "Option C", "Option D"],
      answer: "Option A",
      explanation: "Add an explanation here.",
      imagePosition: { x: 50, y: 50 }
    };

    setEditingContent(prev => {
      const nextQuestions = [...prev.questions, newQuestion];
      const nextSegments = [
        ...prev.segments, 
        {
          id: generateId('seg'),
          label: (nextQuestions.length).toString(),
          color: AUTO_COLORS[prev.questions.length % AUTO_COLORS.length],
          questionId: newQuestionId
        }
      ];
      return { ...prev, questions: nextQuestions, segments: nextSegments };
    });
    setIsDirty(true);
    setShowSuccess("Item Created & Wheel Synced.");
  };

  const handleClearBank = () => {
    if (!window.confirm("Are you sure you want to clear the bank and leave only a blank Question 1?")) return;
    
    const newQuestionId = 'q1';
    const placeholderQuestion: Question = {
      id: newQuestionId,
      type: QuestionType.MCQ,
      text: "",
      options: ["", ""],
      answer: "",
      explanation: "",
      imageUrl: "",
      imagePosition: { x: 50, y: 50 }
    };

    setEditingContent(prev => ({
      ...prev,
      questions: [placeholderQuestion],
      segments: [{
        id: generateId('seg_0'),
        label: "1",
        color: AUTO_COLORS[0],
        questionId: newQuestionId
      }]
    }));
    setIsDirty(true);
    setShowSuccess("Bank Cleared. One blank item remains.");
  };

  const handleDeleteQuestion = (questionId: string) => {
    if (editingContent.questions.length <= 1) {
      alert("Cannot delete the last item. The wheel must have at least one segment.");
      return;
    }
  
    if (!window.confirm("Delete this specific question?")) return;
  
    const idToMatch = String(questionId);

    setEditingContent(prev => {
      const nextQuestions = prev.questions.filter(q => String(q.id) !== idToMatch);
      let nextSegments = prev.segments.filter(s => String(s.questionId) !== idToMatch);
      
      // Re-index purely numeric labels so the wheel stays logical (1, 2, 3...)
      nextSegments = nextSegments.map((seg, idx) => {
        if (/^\d+$/.test(seg.label)) {
          return { ...seg, label: (idx + 1).toString() };
        }
        return seg;
      });

      return {
        ...prev,
        questions: nextQuestions,
        segments: nextSegments
      };
    });
    
    setIsDirty(true);
    setShowSuccess("Question Removed.");
  };

  const handleUpdateQuestion = (id: string, updates: Partial<Question>) => {
    setEditingContent(prev => ({
      ...prev,
      questions: prev.questions.map(q => q.id === id ? { ...q, ...updates } : q)
    }));
    setIsDirty(true);
  };

  const handleUpdateSegment = (id: string, updates: Partial<Segment>) => {
    setEditingContent(prev => ({
      ...prev,
      segments: prev.segments.map(s => s.id === id ? { ...s, ...updates } : s)
    }));
    setIsDirty(true);
  };

  const handleResyncSegments = () => {
    if (!window.confirm("This will regenerate the entire wheel based on your question list. Continue?")) return;

    setEditingContent(prev => {
      const newSegments = prev.questions.map((q, idx) => ({
        id: generateId(`seg_resync_${idx}`),
        label: (idx + 1).toString(),
        color: AUTO_COLORS[idx % AUTO_COLORS.length],
        questionId: q.id
      }));

      return { ...prev, segments: newSegments };
    });
    setIsDirty(true);
    setShowSuccess("Wheel Fully Resynced.");
  };

  const handleExportQuestions = () => {
    downloadJson(editingContent.questions, `CIP_Questions_Bank_${Date.now()}.json`);
    setShowSuccess("Questions Exported.");
  };

  const handleImportQuestions = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const rawData = JSON.parse(event.target?.result as string);
        if (!Array.isArray(rawData)) throw new Error("File must be an array of questions.");

        const importedQuestions = normaliseImportedQuestions(rawData);

        const regeneratedSegments: Segment[] = importedQuestions.map((q, idx) => ({
          id: generateId(`seg_imp_${idx}`),
          label: (idx + 1).toString(),
          color: AUTO_COLORS[idx % AUTO_COLORS.length],
          questionId: q.id
        }));

        setEditingContent(prev => ({
          ...prev,
          questions: importedQuestions,
          segments: regeneratedSegments
        }));
        setIsDirty(true);
        setShowSuccess("Questions Imported & Wheel Regenerated.");
      } catch (err) {
        alert("Import Failed: Invalid JSON format.");
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportSettings = () => {
    const { questions, segments, ...settingsOnly } = editingContent;
    downloadJson(settingsOnly, `CIP_Global_Settings_${Date.now()}.json`);
    setShowSuccess("Settings Exported.");
  };

  const handleImportSettings = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const rawData = JSON.parse(event.target?.result as string);
        const { questions: _q, segments: _s, ...importedSettings } = rawData;

        setEditingContent(prev => ({
          ...prev,
          ...importedSettings
        }));
        setIsDirty(true);
        setShowSuccess("Settings Applied.");
      } catch (err) {
        alert("Import Failed: Invalid Settings JSON.");
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleMediaUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'audio' | 'background') => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result as string;
      setEditingContent(prev => {
        if (type === 'audio') return { ...prev, themeSongUrl: dataUrl };
        return { ...prev, customBackground: { data: dataUrl, mimeType: file.type } };
      });
      setIsDirty(true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const filteredQuestions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return editingContent.questions;
    return editingContent.questions.filter(item => 
      item.text.toLowerCase().includes(q) || 
      (Array.isArray(item.answer) ? item.answer.join(' ') : item.answer).toLowerCase().includes(q)
    );
  }, [editingContent.questions, searchQuery]);

  // ==================================================================================
  // RENDERERS
  // ==================================================================================

  const renderQuestionsTab = () => (
    <div className="space-y-8 pb-10">
      <div className="bg-slate-950/50 p-6 rounded-3xl border border-white/5 flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="flex items-center gap-3">
          <FileJson className="w-8 h-8 text-emerald-500" />
          <div>
            <h3 className="text-lg font-black uppercase tracking-tighter">Bank Management</h3>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest">Questions JSON Only</p>
          </div>
        </div>
        <div className="flex gap-4 w-full md:w-auto">
          <button onClick={handleExportQuestions} className="flex-1 md:flex-none flex items-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 border border-white/5 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer">
            <Download className="w-4 h-4 text-emerald-500" /> Export Bank
          </button>
          <div className="relative flex-1 md:flex-none">
            <button onClick={() => questionsInputRef.current?.click()} className="w-full flex items-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 border border-white/5 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer text-blue-400">
              <UploadCloud className="w-4 h-4" /> Import Bank
            </button>
            <input ref={questionsInputRef} type="file" className="hidden" accept=".json" onChange={handleImportQuestions} />
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-slate-950/50 p-6 rounded-3xl border border-white/5">
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
          <input 
            type="text" 
            placeholder="Search questions..." 
            className="w-full bg-slate-900 border border-slate-800 pl-14 pr-4 py-5 rounded-2xl outline-none focus:border-red-600 transition-all font-bold"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-4">
          <button onClick={handleClearBank} className="px-6 py-5 bg-slate-900 hover:bg-red-950/30 border border-slate-800 hover:border-red-600/50 text-slate-400 hover:text-red-500 rounded-2xl font-black uppercase tracking-widest transition-all flex items-center gap-3 cursor-pointer">
            <Trash2 className="w-5 h-5" /> Clear All
          </button>
          <button onClick={handleAddQuestion} className="px-8 py-5 bg-red-600 hover:bg-red-500 rounded-2xl font-black uppercase italic tracking-tighter shadow-2xl transition-all flex items-center gap-3 whitespace-nowrap cursor-pointer">
            <Plus className="w-6 h-6" /> Create Item
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-12">
        {filteredQuestions.map((q) => (
          <div key={q.id} className="bg-slate-800/20 p-8 rounded-[3.5rem] border border-white/5 hover:border-red-600/30 transition-all relative flex flex-col md:flex-row gap-10">
            <div className="w-full md:w-64 flex-shrink-0 flex flex-col gap-6">
              <div className="aspect-square rounded-3xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center relative shadow-inner group">
                {q.imageUrl ? <img src={q.imageUrl} className="w-full h-full object-cover" style={{ objectPosition: `${q.imagePosition?.x ?? 50}% ${q.imagePosition?.y ?? 50}%` }} alt="Item" /> : <ImageIcon className="w-10 h-10 text-slate-800" />}
                <button 
                  type="button" 
                  onClick={(e) => { e.stopPropagation(); setPreviewQuestion(q); }} 
                  className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white font-black uppercase text-xs gap-2 cursor-pointer z-20"
                >
                  <Eye className="w-4 h-4" /> Quick View
                </button>
              </div>
              <div className="space-y-3 relative z-30">
                <button 
                  type="button" 
                  onClick={(e) => { e.stopPropagation(); setPreviewQuestion(q); }} 
                  className="w-full py-4 bg-blue-600/10 hover:bg-blue-600 border border-blue-600/30 text-blue-500 hover:text-white rounded-xl font-black uppercase text-[10px] tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4" /> Adjust & Preview
                </button>
                <button 
                  type="button" 
                  onClick={(e) => { 
                    e.stopPropagation();
                    handleDeleteQuestion(q.id); 
                  }} 
                  className="w-full py-4 bg-red-950/20 hover:bg-red-600 border border-red-900/40 text-red-500 hover:text-white rounded-xl font-black uppercase text-[10px] tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                >
                  <Trash className="w-4 h-4" /> Delete Question
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-8">
              <div className="flex flex-col md:flex-row gap-4">
                 <div className="flex-1">
                    <label className="text-[10px] font-black uppercase text-slate-500 px-1 mb-2 block tracking-widest">Image Link</label>
                    <div className="flex items-center gap-3 bg-slate-950 border border-slate-800 rounded-2xl p-2.5 focus-within:border-blue-500 transition-colors shadow-inner">
                        <LinkIcon className="w-4 h-4 text-slate-600 ml-1" />
                        <input 
                          className="bg-transparent w-full text-xs font-bold text-slate-300 outline-none placeholder:text-slate-700"
                          placeholder="Paste image URL here"
                          value={q.imageUrl || ''}
                          onChange={e => handleUpdateQuestion(q.id, { imageUrl: e.target.value })}
                        />
                    </div>
                 </div>
                 <div className="flex-shrink-0">
                    <label className="text-[10px] font-black uppercase text-slate-500 px-1 mb-2 block tracking-widest">Type</label>
                    <select 
                      className="w-full bg-slate-950 border border-slate-800 text-[10px] font-black uppercase px-6 py-3.5 rounded-2xl outline-none focus:border-red-600 cursor-pointer text-white shadow-inner" 
                      value={q.type} 
                      onChange={e => handleUpdateQuestion(q.id, { type: e.target.value as QuestionType })}
                    >
                      <option className="bg-slate-900 text-white" value={QuestionType.MCQ}>Multiple Choice</option>
                      <option className="bg-slate-900 text-white" value={QuestionType.TEXT}>Text Entry</option>
                    </select>
                 </div>
              </div>

              <div className="space-y-2">
                 <label className="text-[10px] font-black uppercase text-slate-500 px-1 tracking-widest">Question Text</label>
                 <textarea 
                  className="w-full bg-slate-950 border border-slate-800 p-6 rounded-[2.5rem] outline-none focus:border-red-600 font-bold text-2xl md:text-3xl resize-none shadow-inner text-white"
                  rows={2}
                  value={q.text}
                  onChange={e => handleUpdateQuestion(q.id, { text: e.target.value })}
                 />
              </div>
              
              {q.type === QuestionType.MCQ && (
                <div className="bg-black/20 p-8 rounded-[3rem] border border-white/5 shadow-inner space-y-4">
                   <div className="flex justify-between items-center px-2">
                      <label className="text-[10px] font-black uppercase text-slate-400">Choices</label>
                      <button onClick={() => {
                        const current = q.options || [];
                        handleUpdateQuestion(q.id, { options: [...current, `Option ${current.length + 1}`] });
                      }} className="flex items-center gap-2 px-4 py-2 bg-blue-600/20 hover:bg-blue-600 text-[10px] font-black text-blue-400 hover:text-white rounded-full transition-all cursor-pointer"><Plus className="w-4 h-4" /> Add</button>
                   </div>
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     {q.options?.map((opt, oIdx) => {
                       const isCorrect = Array.isArray(q.answer) ? q.answer.includes(opt) : q.answer === opt;
                       return (
                         <div key={oIdx} className={`flex items-center gap-4 bg-slate-900 p-4 rounded-3xl border-2 transition-all ${isCorrect ? 'border-emerald-500 bg-emerald-500/5' : 'border-slate-800/50 hover:border-slate-700'}`}>
                           <button onClick={() => handleUpdateQuestion(q.id, { answer: opt })} className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 transition-all text-xl font-black cursor-pointer ${isCorrect ? 'bg-emerald-600 text-white shadow-lg' : 'bg-slate-950 text-slate-600 hover:bg-slate-800'}`}>
                             {isCorrect ? <Check className="w-6 h-6" strokeWidth={4} /> : String.fromCharCode(65 + oIdx)}
                           </button>
                           <input className="flex-1 bg-transparent outline-none font-bold text-xl" value={opt} onChange={e => {
                              const nextOpts = [...(q.options || [])];
                              const old = nextOpts[oIdx];
                              nextOpts[oIdx] = e.target.value;
                              const updates: Partial<Question> = { options: nextOpts };
                              if (q.answer === old) updates.answer = e.target.value;
                              handleUpdateQuestion(q.id, updates);
                           }} />
                           <button onClick={() => {
                             if ((q.options?.length || 0) > 2) handleUpdateQuestion(q.id, { options: q.options?.filter((_, idx) => idx !== oIdx) });
                           }} className="p-3 text-red-500 hover:bg-red-500/10 rounded-xl cursor-pointer"><Trash className="w-5 h-5" /></button>
                         </div>
                       );
                     })}
                   </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-500 px-2">Answer</label>
                    <input 
                      readOnly={q.type === QuestionType.MCQ}
                      className={`w-full bg-slate-950 border border-slate-800 p-5 rounded-2xl font-black text-2xl ${q.type === QuestionType.MCQ ? 'text-emerald-500' : 'text-blue-400 focus:border-red-600'} outline-none shadow-inner`}
                      value={Array.isArray(q.answer) ? q.answer.join(', ') : q.answer}
                      onChange={e => { if(q.type === QuestionType.TEXT) handleUpdateQuestion(q.id, { answer: e.target.value.split(',').map(s=>s.trim()) }); }}
                    />
                 </div>
                 <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-500 px-2">Explanation</label>
                    <input className="w-full bg-slate-950 border border-slate-800 p-5 rounded-2xl font-bold text-slate-400 text-lg outline-none focus:border-red-600 shadow-inner" value={q.explanation} onChange={e => handleUpdateQuestion(q.id, { explanation: e.target.value })} />
                 </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderSegmentsTab = () => (
    <div className="space-y-6">
      <div className="bg-slate-950/50 p-6 rounded-3xl border border-white/5 flex items-center justify-between">
         <div className="flex items-center gap-3">
            <LayoutGrid className="w-8 h-8 text-orange-500" />
            <div>
               <h3 className="text-lg font-black uppercase tracking-tighter">Wheel Segments</h3>
               <p className="text-[10px] text-slate-500 uppercase tracking-widest">Customize Appearance</p>
            </div>
         </div>
         <button onClick={handleResyncSegments} className="flex items-center gap-2 px-6 py-3 bg-red-900/20 hover:bg-red-900/40 border border-red-900/40 text-red-500 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer">
            <RotateCcw className="w-4 h-4" /> Reset / Resync
         </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {editingContent.segments.map((seg, idx) => (
           <div key={seg.id} className="bg-slate-800/40 p-4 rounded-2xl border border-white/5 space-y-3">
              <div className="flex justify-between items-center">
                 <span className="text-[10px] font-black uppercase text-slate-500">Slice #{idx + 1}</span>
                 <div className="w-4 h-4 rounded-full shadow-lg" style={{ backgroundColor: seg.color }} />
              </div>
              <div>
                 <label className="text-[8px] font-black uppercase text-slate-600 block mb-1">Label</label>
                 <input 
                   className="w-full bg-slate-950 border border-slate-800 px-3 py-2 rounded-lg text-xs font-bold text-white outline-none focus:border-orange-500"
                   value={seg.label}
                   onChange={e => handleUpdateSegment(seg.id, { label: e.target.value })}
                 />
              </div>
              <div>
                 <label className="text-[8px] font-black uppercase text-slate-600 block mb-1">Color</label>
                 <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 p-1 rounded-lg">
                    <input 
                      type="color" 
                      className="w-6 h-6 rounded overflow-hidden border-none p-0 bg-transparent cursor-pointer"
                      value={seg.color}
                      onChange={e => handleUpdateSegment(seg.id, { color: e.target.value })}
                    />
                    <span className="text-[10px] font-mono text-slate-400">{seg.color}</span>
                 </div>
              </div>
           </div>
        ))}
      </div>
    </div>
  );

  const renderMediaTab = () => (
     <div className="space-y-8">
        <div className="bg-slate-950/50 p-6 rounded-3xl border border-white/5 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Settings2 className="w-8 h-8 text-blue-500" />
            <div>
              <h3 className="text-lg font-black uppercase tracking-tighter">Global Settings</h3>
              <p className="text-[10px] text-slate-500 uppercase tracking-widest">Theme, Audio & Background</p>
            </div>
          </div>
          <div className="flex gap-4">
             <button onClick={handleExportSettings} className="flex items-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 border border-white/5 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer">
                <Download className="w-4 h-4 text-blue-500" /> Export Config
             </button>
             <div className="relative">
                <button onClick={() => settingsInputRef.current?.click()} className="flex items-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 border border-white/5 rounded-xl text-xs font-black uppercase tracking-widest transition-all text-blue-400">
                   <UploadCloud className="w-4 h-4" /> Import Config
                </button>
                <input ref={settingsInputRef} type="file" className="hidden" accept=".json" onChange={handleImportSettings} />
             </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
           <div className="bg-slate-800/20 p-8 rounded-[2.5rem] border border-white/5 space-y-6">
              <div className="flex items-center gap-4 mb-2">
                 <div className="w-12 h-12 rounded-full bg-slate-900 flex items-center justify-center border border-slate-800">
                    <Music className="w-6 h-6 text-pink-500" />
                 </div>
                 <div>
                    <h4 className="font-black uppercase text-white">Theme Song</h4>
                    <p className="text-xs text-slate-500">MP3 / Audio URL</p>
                 </div>
              </div>
              <div className="space-y-3">
                 <input 
                   className="w-full bg-slate-950 border border-slate-800 p-4 rounded-xl text-xs font-bold text-slate-300 outline-none focus:border-pink-500"
                   value={editingContent.themeSongUrl}
                   onChange={e => setEditingContent(prev => ({ ...prev, themeSongUrl: e.target.value }))}
                   placeholder="https://..."
                 />
                 <div className="relative overflow-hidden group">
                    <button onClick={() => musicInputRef.current?.click()} className="w-full py-3 bg-pink-500/10 hover:bg-pink-500 border border-pink-500/30 rounded-xl text-pink-500 hover:text-white text-xs font-black uppercase tracking-widest transition-all">
                       Upload Audio File
                    </button>
                    <input ref={musicInputRef} type="file" accept="audio/*" className="hidden" onChange={e => handleMediaUpload(e, 'audio')} />
                 </div>
              </div>
           </div>

           <div className="bg-slate-800/20 p-8 rounded-[2.5rem] border border-white/5 space-y-6">
              <div className="flex items-center gap-4 mb-2">
                 <div className="w-12 h-12 rounded-full bg-slate-900 flex items-center justify-center border border-slate-800">
                    <Video className="w-6 h-6 text-purple-500" />
                 </div>
                 <div>
                    <h4 className="font-black uppercase text-white">Background</h4>
                    <p className="text-xs text-slate-500">Video / Image URL</p>
                 </div>
              </div>
              <div className="space-y-3">
                 <input 
                   className="w-full bg-slate-950 border border-slate-800 p-4 rounded-xl text-xs font-bold text-slate-300 outline-none focus:border-purple-500"
                   value={editingContent.backgroundVideoUrl}
                   onChange={e => setEditingContent(prev => ({ ...prev, backgroundVideoUrl: e.target.value }))}
                   placeholder="https://..."
                 />
                 <div className="relative overflow-hidden group">
                    <button onClick={() => bgInputRef.current?.click()} className="w-full py-3 bg-purple-500/10 hover:bg-purple-500 border border-purple-500/30 rounded-xl text-purple-500 hover:text-white text-xs font-black uppercase tracking-widest transition-all">
                       Upload Media File
                    </button>
                    <input ref={bgInputRef} type="file" accept="video/*,image/*" className="hidden" onChange={e => handleMediaUpload(e, 'background')} />
                 </div>
              </div>
           </div>
        </div>

        <div className="bg-slate-800/20 p-8 rounded-[2.5rem] border border-white/5 space-y-6">
             <h4 className="font-black uppercase text-white mb-4">Display Options</h4>
             <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                   <label className="text-[10px] font-black uppercase text-slate-500">Wheel Scale (Default)</label>
                   <input 
                      type="number" 
                      step="0.1" 
                      className="w-full bg-slate-950 border border-slate-800 p-3 rounded-xl font-bold text-white"
                      value={editingContent.wheelScale || 1}
                      onChange={e => setEditingContent(prev => ({ ...prev, wheelScale: parseFloat(e.target.value) }))}
                   />
                </div>
                <div className="space-y-2">
                   <label className="text-[10px] font-black uppercase text-slate-500">Default Theme</label>
                   <select 
                      className="w-full bg-slate-950 border border-slate-800 p-3 rounded-xl font-bold text-white"
                      value={editingContent.theme || 'transparent'}
                      onChange={e => setEditingContent(prev => ({ ...prev, theme: e.target.value as any }))}
                   >
                      <option className="bg-slate-900 text-white" value="dark">Dark</option>
                      <option className="bg-slate-900 text-white" value="light">Light</option>
                      <option className="bg-slate-900 text-white" value="transparent">Transparent</option>
                   </select>
                </div>
             </div>
        </div>
     </div>
  );

  return (
    <div className="fixed inset-0 z-[100] text-white flex items-center justify-center bg-black/80 backdrop-blur-xl animate-in fade-in">
      <div className="w-full h-full md:w-[95vw] md:h-[95vh] bg-slate-950 border border-white/10 rounded-none md:rounded-[3rem] shadow-2xl overflow-hidden flex flex-col relative">
        
        <div className="flex-shrink-0 p-6 md:p-8 flex items-center justify-between border-b border-white/5 bg-slate-900/50">
           <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-red-600 rounded-2xl flex items-center justify-center shadow-lg shadow-red-600/20">
                 <Settings className="w-6 h-6 text-white" />
              </div>
              <div>
                 <h2 className="text-2xl font-black uppercase tracking-tighter text-white">Game Admin</h2>
                 <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Version {editingContent.version}</p>
              </div>
           </div>

           <div className="flex items-center gap-4">
              {showSuccess && (
                 <div className="hidden md:flex items-center gap-2 px-4 py-2 bg-emerald-500/10 text-emerald-500 rounded-lg border border-emerald-500/20 animate-in slide-in-from-top-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span className="text-xs font-black uppercase tracking-wide">{showSuccess}</span>
                 </div>
              )}
              <button 
                onClick={handleSaveGlobal} 
                disabled={!isDirty}
                className={`flex items-center gap-2 px-8 py-4 rounded-2xl font-black uppercase tracking-widest transition-all ${isDirty ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20' : 'bg-white/5 text-slate-500 cursor-not-allowed'}`}
              >
                 <Save className="w-5 h-5" /> Save Changes
              </button>
              <button onClick={onClose} className="p-4 bg-white/5 hover:bg-white/10 rounded-2xl transition-colors text-white">
                 <X className="w-6 h-6" />
              </button>
           </div>
        </div>

        <div className="flex-1 flex min-h-0">
           <div className="w-20 md:w-64 bg-slate-900/30 border-r border-white/5 flex flex-col py-6 gap-2">
              <button 
                onClick={() => setActiveTab('questions')}
                className={`flex items-center gap-4 px-6 py-4 mx-4 rounded-xl transition-all ${activeTab === 'questions' ? 'bg-red-600 text-white shadow-lg' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
              >
                 <HelpCircle className="w-5 h-5" />
                 <span className="hidden md:block font-black uppercase text-xs tracking-widest">Questions</span>
              </button>
              <button 
                onClick={() => setActiveTab('segments')}
                className={`flex items-center gap-4 px-6 py-4 mx-4 rounded-xl transition-all ${activeTab === 'segments' ? 'bg-orange-500 text-white shadow-lg' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
              >
                 <LayoutGrid className="w-5 h-5" />
                 <span className="hidden md:block font-black uppercase text-xs tracking-widest">Wheel Slices</span>
              </button>
              <button 
                onClick={() => setActiveTab('media')}
                className={`flex items-center gap-4 px-6 py-4 mx-4 rounded-xl transition-all ${activeTab === 'media' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
              >
                 <Settings2 className="w-5 h-5" />
                 <span className="hidden md:block font-black uppercase text-xs tracking-widest">Settings</span>
              </button>
           </div>

           <div className="flex-1 overflow-y-auto custom-scrollbar p-6 md:p-10 bg-slate-950 relative">
              <div className="max-w-7xl mx-auto">
                 {activeTab === 'questions' && renderQuestionsTab()}
                 {activeTab === 'segments' && renderSegmentsTab()}
                 {activeTab === 'media' && renderMediaTab()}
              </div>
           </div>
        </div>
      </div>
      
      {previewQuestion && (
        <div className="fixed inset-0 z-[110] text-white flex items-center justify-center p-2 md:p-4 bg-black/90 backdrop-blur-2xl animate-in fade-in">
          <div className="relative w-full max-w-[98vw] h-[96vh] bg-slate-950 rounded-[3rem] md:rounded-[4rem] border border-white/10 overflow-hidden shadow-2xl">
            <button 
              onClick={() => setPreviewQuestion(null)} 
              className="absolute top-10 right-10 z-[130] p-4 bg-black/60 hover:bg-black rounded-full text-white transition-all shadow-xl border border-white/10 active:scale-90"
            >
              <X className="w-8 h-8" />
            </button>
            <div className="w-full h-full">
              <QuestionModal 
                question={previewQuestion} 
                onAnswer={() => {}} 
                onSkip={() => {}} 
                onUpdateQuestion={handleUpdateQuestion}
                theme={editingContent.theme}
                isInline={true}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPanel;