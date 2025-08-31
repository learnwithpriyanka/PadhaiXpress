import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../../supabaseClient';

export default function SubjectContent({ role = 'customer' }) {
  const { year, subject } = useParams();
  const [content, setContent] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', paper_type: '', file: null });
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const fetchContent = async () => {
      const { data } = await supabase
        .from('notes_content')
        .select('*')
        .eq('year', year)
        .eq('subject', subject);
      setContent(data || []);
    };
    fetchContent();
  }, [year, subject]);

  const handleAddContent = async () => {
    if (!form.name || !form.paper_type || !form.file) return;
    setUploading(true);
    // Upload file to Supabase Storage
    const fileExt = form.file.name.split('.').pop();
    const filePath = `${year}/${subject}/${Date.now()}_${form.name}.${fileExt}`;
    let { data: uploadData, error: uploadError } = await supabase.storage
      .from('notes-files')
      .upload(filePath, form.file);
    if (uploadError) {
      alert('File upload failed');
      setUploading(false);
      return;
    }
    const file_url = supabase.storage.from('notes-files').getPublicUrl(filePath).data.publicUrl;
    await supabase.from('notes_content').insert([{
      year, subject, name: form.name, paper_type: form.paper_type, file_url
    }]);
    setForm({ name: '', paper_type: '', file: null });
    setShowAdd(false);
    setUploading(false);
    // Refresh
    const { data } = await supabase.from('notes_content').select('*').eq('year', year).eq('subject', subject);
    setContent(data || []);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this content?')) return;
    await supabase.from('notes_content').delete().eq('id', id);
    setContent(content.filter(c => c.id !== id));
  };

  return (
    <div>
      <h2>{subject} - {year}</h2>
      {role === 'admin' && (
        <div>
          <button onClick={() => setShowAdd(!showAdd)}>+ Add Content</button>
          {showAdd && (
            <div>
              <input
                placeholder="Content Name"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              />
              <select
                value={form.paper_type}
                onChange={e => setForm(f => ({ ...f, paper_type: e.target.value }))}
              >
                <option value="">Select Paper Type</option>
                <option value="revision">Revision</option>
                <option value="notes">Notes</option>
                <option value="question paper">Question Paper</option>
              </select>
              <input
                type="file"
                accept="application/pdf"
                onChange={e => setForm(f => ({ ...f, file: e.target.files[0] }))}
              />
              <button onClick={handleAddContent} disabled={uploading}>
                {uploading ? 'Uploading...' : 'Add'}
              </button>
            </div>
          )}
        </div>
      )}
      <div>
        {content.map(c => (
          <div key={c.id} style={{border: '1px solid #eee', margin: 8, padding: 8, borderRadius: 6}}>
            <div><b>{c.name}</b> ({c.paper_type})</div>
            <a href={c.file_url} target="_blank" rel="noopener noreferrer">Preview</a>
            {role === 'admin' && (
              <button style={{marginLeft: 8}} onClick={() => handleDelete(c.id)}>Delete</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}