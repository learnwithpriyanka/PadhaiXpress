import './Notespage.css';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const years = [
  { to: '/firstyearnotes', label: 'First Year', className: 'notes-1st' },
  { to: '/secondyearnotes', label: 'Second Year', className: 'notes-2nd' },
  { to: '/thirdyearnotes', label: 'Third Year', className: 'notes-3rd' },
  { to: '/fourthyearnotes', label: 'Fourth Year', className: 'notes-4th' },
];

export default function Notes() {
  return (
    <div className="notesp">
      <div className="notes-header">
        {years.map((year) => (
          <Link key={year.to} to={year.to} className={year.className}>
            <span className="notes-year-label">{year.label}</span>
            <span className="notes-explore">Explore</span>
            <span className="card-info" aria-hidden="true"><ArrowRight size={20} /></span>
          </Link>
        ))}
      </div>
    </div>
  );
}
