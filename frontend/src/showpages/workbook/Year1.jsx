import React, { useState } from 'react';
import "./Year1.css";
import { useNavigate, Link } from "react-router-dom";

function Year1() {
    const [year, setYear] = useState('');
    const [semester, setSemester] = useState('');
    const navigate = useNavigate();

    const handleReset = () => {
        setYear('');
        setSemester('');
    };

    const handleNext = () => {
        if (year && semester) {
            let path = "";
            const semStr = semester === '1' ? "oddsem" : "evensem";
            
            if(year === '1') {
                path = `/workbook/year1/firstyear${semStr}`;
            } else if(year === '2') {
                path = `/workbook/year1/secondyear${semStr}`;
            } else if(year === '3') {
                path = `/workbook/year1/thirdyear${semStr}`;
            } else if(year === '4') {
                path = `/workbook/year1/fourthyear${semStr}`;
            }
            
            if (path) {
                navigate(path);
            } else {
                alert(`Invalid year selected`);
            }
        } else {
            alert('Please select both Year and Semester.');
        }
    };

    return (
        
        <div className="simple-year1">
            <div className="simple-card">
                <h2>Select Year and Semester</h2>
                
                <div className="form-group">
                    <label>Year:</label>
                    <select
                        value={year}
                        onChange={(e) => setYear(e.target.value)}
                    >
                        <option value="">Select Year</option>
                        <option value="1">1st Year</option>
                        <option value="2">2nd Year</option>
                        <option value="3">3rd Year</option>
                        <option value="4">4th Year</option>
                    </select>
                </div>

            

                <div className="form-group">
                    <label>Semester:</label>
                    <select
                        value={semester}
                        onChange={(e) => setSemester(e.target.value)}
                    >
                        <option value="">Select Semester</option>
                        <option value="1">Odd Sem</option>
                        <option value="2">Even Sem</option>
                    </select>
                </div>

                <div className="button-group">
                    <button className="reset-btn" onClick={handleReset}>Reset</button>
                    <button className="next-btn" onClick={handleNext}>Next</button>
                </div>
            </div>
        </div>
    );
}

export default Year1;