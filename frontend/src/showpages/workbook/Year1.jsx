import React, { useState } from 'react';
import "./Year1.css";
import { useNavigate } from "react-router-dom";
import { GraduationCap, Calendar, BookOpen, ArrowRight, RotateCcw } from "lucide-react";

function Year1() {
    const [year, setYear] = useState('');
    const [semester, setSemester] = useState('');
    const navigate = useNavigate();

    const handleReset = () => {
        setYear('');
        setSemester('');
    };

    const handleYearChange = (e) => {
        const selectedYear = e.target.value;
        setYear(selectedYear);

        if (selectedYear === 'all') {
            setSemester('');
        }
    };

    const handleNext = () => {
        if (year === 'all') {
            navigate('/workbook/all-workbooks');
            return;
        }

        if (semester === 'all') {
            if (year === '1') {
                navigate('/workbook/year1/firstyearallsem');
            } else if (year === '2') {
                navigate('/workbook/year1/secondyearallsem');
            } else if (year === '3') {
                navigate('/workbook/year1/thirdyearallsem');
            } else if (year === '4') {
                navigate('/workbook/year1/fourthyearallsem');
            }
            return;
        }

        if (year && semester) {
            if(year === '1' && semester === '1') {
                navigate("/workbook/year1/firstyearoddsem");
            }else if(year === '1' && semester === '2') {
                navigate("/workbook/year1/firstyearevensem");
            }else if(year === '2' && semester === '1') {
                navigate("/workbook/year1/secondyearoddsem");
            }
            else if(year === '2' && semester === '2') {
                navigate("/workbook/year1/secondyearevensem");
            }
            else if(year === '3' && semester === '1') {
                navigate("/workbook/year1/thirdyearoddsem");
            }
            else if(year === '3' && semester === '2') {
                navigate("/workbook/year1/thirdyearevensem");
            }
            else if(year === '4' && semester === '1') {
                navigate("/workbook/year1/fourthyearoddsem");
            }
            else if(year === '4' && semester === '2') {
                navigate("/workbook/year1/fourthyearevensem");
            }
        }
    };

    const canProceed = year === 'all' || Boolean(year && semester);
    const hint = !year
        ? 'Select your year to continue — or choose All Workbooks.'
        : year !== 'all' && !semester
            ? 'Now select a semester to continue.'
            : '';

    const years = [
        { value: '1', label: '1st Year' },
        { value: '2', label: '2nd Year' },
        { value: '3', label: '3rd Year' },
        { value: '4', label: '4th Year' },
        { value: 'all', label: 'All Workbooks' },
    ];
    const semesters = [
        { value: '1', label: 'Odd Sem', hint: '1st, 3rd, 5th, 7th' },
        { value: '2', label: 'Even Sem', hint: '2nd, 4th, 6th, 8th' },
        { value: 'all', label: 'All', hint: 'Both semesters' },
    ];

    return (
        <div className="simple-year1">
            <div className="portal-card">
                <div className="portal-card-header">
                    <div className="portal-icon-wrapper">
                        <GraduationCap size={26} />
                    </div>
                    <h2 className="portal-title">Select Year &amp; Semester</h2>
                    <p className="portal-subtitle">Choose your academic year and semester to see your workbooks.</p>
                </div>

                <div className="portal-form-body">
                    <div className="portal-form-group">
                        <span className="portal-label">
                            <Calendar size={15} className="label-icon" />
                            Academic Year
                        </span>
                        <div className="portal-options portal-options-year" role="radiogroup" aria-label="Academic Year">
                            {years.map((y) => (
                                <button
                                    key={y.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={year === y.value}
                                    className={`portal-option${year === y.value ? ' is-selected' : ''}`}
                                    onClick={() => handleYearChange({ target: { value: y.value } })}
                                >
                                    {y.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="portal-form-group">
                        <span className="portal-label">
                            <BookOpen size={15} className="label-icon" />
                            Semester
                        </span>
                        <div className="portal-options portal-options-sem" role="radiogroup" aria-label="Semester">
                            {semesters.map((sem) => (
                                <button
                                    key={sem.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={semester === sem.value}
                                    disabled={year === 'all'}
                                    className={`portal-option portal-option-sem${semester === sem.value ? ' is-selected' : ''}`}
                                    onClick={() => setSemester(sem.value)}
                                >
                                    <span className="portal-option-label">{sem.label}</span>
                                    <span className="portal-option-hint">{sem.hint}</span>
                                </button>
                            ))}
                        </div>
                        {year === 'all' && (
                            <p className="portal-note">All Workbooks selected — no need to choose a semester, just tap Next.</p>
                        )}
                    </div>

                    {hint && <p className="portal-note portal-hint" role="status">{hint}</p>}
                    <div className="portal-button-group">
                        <button type="button" className="portal-btn-reset" onClick={handleReset}>
                            <RotateCcw size={16} />
                            <span>Reset</span>
                        </button>
                        <button type="button" className="portal-btn-next" onClick={handleNext} disabled={!canProceed} aria-disabled={!canProceed}>
                            <span>Next</span>
                            <ArrowRight size={16} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Year1;