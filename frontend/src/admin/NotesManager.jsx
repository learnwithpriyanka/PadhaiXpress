import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import AdminSidebar from './AdminSidebar';
 
import './NotesManager.css';

const yearsList = [
  '1st year',
  '2nd year',
  '3rd year',
  '4th year'
];

export default function NotesManager() {
  const [year, setYear] = useState(yearsList[0]);
  const [contents, setContents] = useState([]);
  const [grouped, setGrouped] = useState({});
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ subject: '', name: '', paper_type: '', file: null });
  const [uploading, setUploading] = useState(false);
  const [showAddForSubject, setShowAddForSubject] = useState(null); // subject name or null
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    const fetchContents = async () => {
      setLoading(true);
      setLoadError('');
      const { data, error } = await supabase
        .from('notes_content')
        .select('*')
        .eq('year', year);
      if (error) setLoadError(error.message || 'Notes load nahi hue.');
      setContents(data || []);
      setLoading(false);
    };
    fetchContents();
  }, [year]);

  useEffect(() => {
    const bySubject = {};
    contents.forEach(item => {
      if (!bySubject[item.subject]) bySubject[item.subject] = [];
      bySubject[item.subject].push(item);
    });
    setGrouped(bySubject);
  }, [contents]);

  const handleAddSubject = async (subjectOverride = null) => {
    const subjectToUse = subjectOverride || form.subject;
    if (!subjectToUse || !form.name || !form.paper_type || !form.file) return;
    setUploading(true);
    // Sanitize path segments to avoid invalid storage keys (tabs, slashes, special chars)
    const toKeySafe = (s) =>
      (s || '')
        .normalize('NFKD')
        .replace(/[\t\r\n]/g, ' ')     // remove control chars
        .replace(/[\\/]+/g, '-')        // no slashes in segments
        .replace(/[?#%*:|"<>]/g, '')     // strip unsafe characters
        .trim()
        .replace(/\s+/g, '-');           // spaces to hyphen

    const safeYear = toKeySafe(year);
    const safeSubject = toKeySafe(subjectToUse);
    const safeName = toKeySafe(form.name);

    const fileExt = form.file.name.split('.').pop();
    const filePath = `${safeYear}/${safeSubject}/${Date.now()}_${safeName}.${fileExt}`;
    let { error: uploadError } = await supabase.storage
      .from('notes-pdfs')
      .upload(filePath, form.file);
    if (uploadError) {
      alert('File upload f@ailed');
      setUploading(false);
      return;
    }
    const file_url = supabase.storage.from('notes-pdfs').getPublicUrl(filePath).data.publicUrl;
    await supabase.from('notes_content').insert([{ year, subject: subjectToUse, name: form.name, paper_type: form.paper_type, file_url }]);
    setForm({ subject: '', name: '', paper_type: '', file: null });
    setShowAdd(false);
    setShowAddForSubject(null);
    setUploading(false);
    // Refresh
    const { data } = await supabase.from('notes_content').select('*').eq('year', year);
    setContents(data || []);
  };

  const handleDeleteSubject = async (subject) => {
    if (!window.confirm(`Delete all content for subject "${subject}" in ${year}?`)) return;
    await supabase.from('notes_content').delete().eq('year', year).eq('subject', subject);
    setContents(contents.filter(c => c.subject !== subject));
  };

  return (
    <div className="admin-main-wrapper">
      <AdminSidebar />
      <div className="admin-content-area">
        <div className="nm-container">
          <h2 className="nm-title">Notes Manager</h2>

          <div className="nm-header">
            <div className="nm-year-card nm-card">
              <label className="nm-label" htmlFor="nm-year">Select Academic Year</label>
              <select
                id="nm-year"
                className="nm-select"
                value={year}
                onChange={e => setYear(e.target.value)}
              >
                {yearsList.map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

        <div className="nm-actions">
          <button className="nm-button nm-button--primary" onClick={() => setShowAdd(!showAdd)}>
            {showAdd ? 'Close' : '+ Add Subject'}
          </button>
        </div>
      </div>

      {showAdd && (
        <div className="nm-card nm-form">
          <div className="nm-form-row">
            <input
              className="nm-input nm-input-group"
              aria-label="Subject"
              placeholder="Subject"
              value={form.subject}
              onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
            />
            <input
              className="nm-input nm-input-group"
              aria-label="Content Name"
              placeholder="Content Name"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            />
            <select
              aria-label="Paper Type"
              className="nm-select-inline nm-input-group"
              value={form.paper_type}
              onChange={e => setForm(f => ({ ...f, paper_type: e.target.value }))}
            >
              <option value="">Paper Type</option>
              <option value="revision">Revision</option>
              <option value="notes">Notes</option>
              <option value="question paper">Question Paper</option>
            </select>
            <input
              aria-label="Upload PDF file"
              className="nm-file nm-input-group"
              type="file"
              accept="application/pdf"
              onChange={e => setForm(f => ({ ...f, file: e.target.files[0] }))}
            />
          </div>
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <button className="nm-button nm-button--primary" onClick={() => handleAddSubject()} disabled={uploading}>
              {uploading ? 'Uploading...' : 'Add'}
            </button>
            <button className="nm-button nm-button--secondary" onClick={() => setShowAdd(false)}>Cancel</button>
          </div>
        </div>
      )}

      {loading && <div className="nm-status" role="status" aria-live="polite">Notes load ho rahe hain…</div>}
      {!loading && loadError && <div className="nm-status nm-status--error" role="alert">Notes load nahi hue: {loadError}</div>}
      <div className="nm-grid">
        {!loading && !loadError && Object.keys(grouped).length === 0 && (
          <div className="nm-empty">No subjects yet.</div>
        )}

        {Object.keys(grouped).map(subject => (
          <div key={subject} className="nm-card nm-subject-card">
            <div className="nm-card-header">
              <h3 className="nm-subject-title">{subject}</h3>
              <div className="nm-card-actions">
                <button className="nm-button nm-button--danger" onClick={() => handleDeleteSubject(subject)} aria-label={`Delete subject ${subject}`} title="Delete subject">
                  <i className="fa-solid fa-trash" aria-hidden="true"></i>
                </button>
                <button
                  className="nm-button nm-button--secondary"
                  aria-label={`Add content to ${subject}`}
                  title="Add content"
                  onClick={() => {
                    setShowAddForSubject(subject);
                    setForm(f => ({ ...f, subject, name: '', paper_type: '', file: null }));
                  }}
                >
                  + 
                </button>
              </div>
            </div>

            {showAddForSubject === subject && (
              <div className="nm-subform">
                <div className="nm-form-row">
                  <input className="nm-input nm-input-group" value={subject} disabled aria-label="Subject" />
                  <input
                    className="nm-input nm-input-group"
                    aria-label="Content Name"
                    placeholder="Content Name"
                    value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  />
                  <select
                    aria-label="Paper Type"
                    className="nm-select-inline nm-input-group"
                    value={form.paper_type}
                    onChange={e => setForm(f => ({ ...f, paper_type: e.target.value }))}
                  >
                    <option value="">Paper Type</option>
                    <option value="revision">Revision</option>
                    <option value="notes">Notes</option>
                    <option value="question paper">Question Paper</option>
                  </select>
                  <input
                    aria-label="Upload PDF file"
                    className="nm-file nm-input-group"
                    type="file"
                    accept="application/pdf"
                    onChange={e => setForm(f => ({ ...f, file: e.target.files[0] }))}
                  />
                </div>
                <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                  <button className="nm-button nm-button--primary" onClick={() => handleAddSubject(subject)} disabled={uploading}>
                    {uploading ? 'Uploading...' : 'Add'}
                  </button>
                  <button className="nm-button nm-button--ghost" onClick={() => setShowAddForSubject(null)}>Cancel</button>
                </div>
              </div>
            )}

            <div className="nm-list">
              {grouped[subject].map(c => (
                <div key={c.id} className="nm-item">
                  <div>
                    <b>{c.name}</b> <span className="nm-tag">({c.paper_type})</span>
                  </div>
                  <a className="nm-link" href={c.file_url} target="_blank" rel="noopener noreferrer">Preview</a>
                </div>
              ))}
            </div>
          </div>
        ))}
        </div>
      </div>
    </div>
  </div>
);
}