import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabaseClient';

export default function YearSubjects({ role = 'customer' }) {
  const { year } = useParams();
  const [subjects, setSubjects] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchSubjects = async () => {
      const { data } = await supabase
        .from('subjects')
        .select('*')
        .eq('year', year);
      setSubjects(data || []);
    };
    fetchSubjects();
  }, [year]);

  const handleAddSubject = async () => {
    if (!newSubject) return;
    await supabase.from('subjects').insert([{ year, name: newSubject }]);
    setNewSubject('');
    setShowAdd(false);
    // Refresh
    const { data } = await supabase.from('subjects').select('*').eq('year', year);
    setSubjects(data || []);
  };

  return (
    <div>
      <h2>{year} Subjects</h2>
      {role === 'admin' && (
        <div>
          <button onClick={() => setShowAdd(!showAdd)}>+ Add Subject</button>
          {showAdd && (
            <div>
              <input value={newSubject} onChange={e => setNewSubject(e.target.value)} placeholder="Subject name" />
              <button onClick={handleAddSubject}>Add</button>
            </div>
          )}
        </div>
      )}
      <div style={{display: 'flex', flexWrap: 'wrap', gap: 16}}>
        {subjects.map(subj => (
          <div key={subj.id} style={{border: '1px solid #ccc', padding: 16, borderRadius: 8}}>
            <h4>{subj.name}</h4>
            <button onClick={() => navigate(/notes/${encodeURIComponent(year)}/${encodeURIComponent(subj.name)})}>
              View Content
            </button>
            {role === 'admin' && (
              <button style={{marginLeft: 8}} onClick={() => navigate(/notes/${encodeURIComponent(year)}/${encodeURIComponent(subj.name)}/manage)}>
                Add Content
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}