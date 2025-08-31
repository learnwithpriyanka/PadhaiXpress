import './FourthYearNotes.css';
import { renderYearNotes } from './renderYearNotes';
import React, { useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { useState } from 'react';

export default function FourthYearNotes() {
  const year = '4th year';
  const [contents, setContents] = useState([]);
  const [grouped, setGrouped] = useState({});

  useEffect(() => {
    const fetchContents = async () => {
      const { data } = await supabase
        .from('notes_content')
        .select('*')
        .eq('year', year);
      setContents(data || []);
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
    description: 'Prepare well for exams in less time.',
    items: grouped[subject].map(content => ({
      name: content.name,
      href: `${content.file_url}#toolbar=0&navpanes=0&scrollbar=0`,
      meta: content.paper_type,
    })),
  }));

  return (
    <>
      {renderYearNotes({
        heading: 'Fourth Year – Practice Sets',
        subheading: 'Click a topic to view the list of Notes and Practice Sets.',
        sections,
      })}
    </>
  );
}