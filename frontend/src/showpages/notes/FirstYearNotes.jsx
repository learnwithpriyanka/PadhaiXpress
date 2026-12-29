import './FirstYearNotes.css';
import { renderYearNotes } from './renderYearNotes';
import React, { useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { useState } from 'react';

export default function FirstYearNotes() {
    const year = '1st year';
    const [contents, setContents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
    const [grouped, setGrouped] = useState({});
    const [showAddContent, setShowAddContent] = useState(false);  
    const [form, setForm] = useState({ subject: '', name: '', paper_type: '', file: null });
    const [uploading, setUploading] = useState(false);    
    
    useEffect(() => {
        const fetchContents = async () => {
            setLoading(true);
            setError('');
            const { data, error: fetchError } = await supabase
                .from('notes_content')
                .select('*')
                .eq('year', year);
            if (fetchError) {
                setError('Notes could not be loaded. Please check your internet and refresh the page.');
                setContents([]);
            } else {
                setContents(data || []);
            }
            setLoading(false);
        };
        fetchContents();
    }, [year]);


    useEffect(() => {
        // Group by subject
        const bySubject = {};
        contents.forEach(item => {
            if (!bySubject[item.subject]) bySubject[item.subject] = [];
            bySubject[item.subject].push(item);
        });
        setGrouped(bySubject);
    }, [contents]);

    // Build sections dynamically from grouped subjects
    const sections = Object.keys(grouped).map(subject => ({
        title: subject,
        description: 'Prepare well for exams in less time.', // Optionally add a description per subject
        items: grouped[subject].map(content => ({
            name: content.name,
            href: `${content.file_url}#toolbar=0&navpanes=0&scrollbar=0`,
            meta: content.paper_type
            
    

        }))
    }));

    return (
        <>
        {renderYearNotes({
            heading: 'First Year – Practice Sets',
            subheading: 'Click a topic to view the list of Notes and Practice Sets.',
            sections,
            loading,
            error,
        })}
        <div className="preview">
    {/* <iframe
    //   src={'https://cepecepyxyoguuturlod.supabase.co/storage/v1/object/public/notes-pdfs/#toolbar=0&navpanes=0&scrollbar=0'}
      width="600"
      height="400"
      title='Preview'
    /> */}
  </div>
        </>
    );
}