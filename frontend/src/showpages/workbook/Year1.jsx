import React, { useState } from 'react';
import "./Year1.css";
import { useNavigate } from "react-router-dom";

function Year1() {
    const [year, setYear] = useState('');
    const navigate = useNavigate();

    const handleReset = () => {
        setYear('');
    };

    const handleNext = () => {
        if (year) {
            if(year === '1') {
                navigate("/workbook/firstyear");
            }else if(year === '2') {
                navigate("/workbook/secondyear");
            }else if(year === '3') {
                navigate("/workbook/thirdyear");
            }else if(year === '4') {
                navigate("/workbook/fourthyear");
            }
            else{
                alert(`Invalid year selected`);
            }
        } else {
            alert('Please select a Year.');
        }
    };

    return (
    <div className="simple-year1">
      <div className="simple-card">
                <h2>Select Year</h2>

        <div className='workbooks-header'>
          <Link to='/firstyearworkbooks' className='notes-1st'>
            <button>First Year</button>
            <h6>Explore</h6>
            <h3 className='card-info'><i class="fa-solid fa-arrow-right-long"></i></h3>
          </Link>
          

          <Link to='/secondyearworkbooks' className='notes-2nd'>
            <button>Second Year</button>
            <h6>Explore</h6>
            <h3 className='card-info'><i class="fa-solid fa-arrow-right-long"></i></h3>
          </Link>
          <Link to='/thirdyearworkbooks' className='notes-3rd'>
            <button>Third Year</button>
            <h6>Explore</h6>
            <h3 className='card-info'><i class="fa-solid fa-arrow-right-long"></i></h3>
          </Link>
          
          <Link to='/fourthyearworkbooks' className='notes-4th'>
            <button>Fourth Year</button>
            <h6>Explore</h6>
            <h3 className='card-info'><i class="fa-solid fa-arrow-right-long"></i></h3>
          </Link>
        </div>

                {/* <div className="button-group">
                    <button className="reset-btn" onClick={handleReset}>Reset</button>
                    <button className="next-btn" onClick={handleNext}>Next</button>
                </div> */}
            </div>
        </div>
    );
}

export default Year1;