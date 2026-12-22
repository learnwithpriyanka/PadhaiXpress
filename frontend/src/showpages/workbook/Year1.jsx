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
            } else {
                alert('Please select a Year or choose All Workbooks.');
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
            else{
            alert(`Selected Year: ${year}, Semester: ${semester}`);
            }
        } else {
            alert('Please select both Year and Semester.');
        }
    };

    return (
        <div className="simple-year1">
            <div className="portal-card">
                {/* Header Icon & Title */}
                <div className="portal-card-header">
                    <div className="portal-icon-wrapper">
                        <GraduationCap size={24} />
                    </div>
                    <h2 className="portal-title">Select Year & Semester</h2>
                    <p className="portal-subtitle">Choose your academic year and semester to continue.</p>
                </div>

                {/* Form Inputs */}
                <div className="portal-form-body">
                    <div className="portal-form-group">
                        <label className="portal-label">
                            <Calendar size={14} className="label-icon" />
                            <span>Academic Year</span>
                        </label>
                        <div className="select-wrapper">
                            <select
                                className="portal-select"
                                value={year}
                                onChange={handleYearChange}
                            >
                                <option value="">Select Year</option>
                                <option value="all">All Workbooks</option>
                                <option value="1">1st Year</option>
                                <option value="2">2nd Year</option>
                                <option value="3">3rd Year</option>
                                <option value="4">4th Year</option>
                            </select>
                        </div>
                    </div>

                    <div className="portal-form-group">
                        <label className="portal-label">
                            <BookOpen size={14} className="label-icon" />
                            <span>Semester</span>
                        </label>
                        <div className="select-wrapper">
                            <select
                                className="portal-select"
                                value={semester}
                                onChange={(e) => setSemester(e.target.value)}
                            >
                                <option value="">Select Semester</option>
                                <option value="all">All</option>
                                <option value="1">Odd Sem (1st, 3rd, 5th, 7th)</option>
                                <option value="2">Even Sem (2nd, 4th, 6th, 8th)</option>
                            </select>
                        </div>
                    </div>

                    {/* Equal-Width Buttons */}
                    <div className="portal-button-group">
                        <button className="portal-btn-reset" onClick={handleReset}>
                            <RotateCcw size={15} />
                            <span>Reset</span>
                        </button>
                        <button className="portal-btn-next" onClick={handleNext}>
                            <span>Next</span>
                            <ArrowRight size={15} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Year1;