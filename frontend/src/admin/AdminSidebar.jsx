import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import './AdminSidebar.css';

const links = [
  { to: '/admin-dashboard', label: 'Dashboard' },
  { to: '/admin-dashboard/product-manager', label: 'Products' },
  { to: '/admin-dashboard/lab-pricing', label: 'Lab Workbook Pricing' },
  { to: '/admin-dashboard/announcement', label: 'Announcement Bar' },
  { to: '/admin-dashboard/coupons', label: 'Coupons' },
  { to: '/admin-dashboard/custom-workbooks', label: 'Custom Workbooks' },
  { to: '/admin-dashboard/capstone-diary', label: 'Capstone Diary' },
  { to: '/admin-dashboard/delivered-orders/odd', label: 'Delivered (Odd Sem)' },
  { to: '/admin-dashboard/delivered-orders/even', label: 'Delivered (Even Sem)' },
  { to: '/admin-dashboard/cancelled-orders', label: 'Cancelled Orders' },
  { to: '/admin-dashboard/notes-manager', label: 'NotesManager' },
  { to: '/admin-dashboard/issues', label: 'Order Issues' },
];

export default function AdminSidebar() {
  const [isOpen, setIsOpen] = useState(false);

  const toggleSidebar = () => setIsOpen(!isOpen);
  const closeSidebar = () => setIsOpen(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setIsOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen]);

  return (
    <>
      <button 
        className="admin-sidebar-toggle-btn" 
        onClick={toggleSidebar} 
        aria-label="Toggle Admin Menu"
        aria-expanded={isOpen}
        aria-controls="admin-sidebar-nav"
      >
        {isOpen ? <X size={22} /> : <Menu size={22} />}
        <span>Admin Menu</span>
      </button>

      {isOpen && <div className="admin-sidebar-backdrop" onClick={closeSidebar} />}

      <aside id="admin-sidebar-nav" className={`admin-sidebar ${isOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-header">Admin Panel</div>
        <nav>
          {links.map(link => (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={closeSidebar}
              className={({ isActive }) =>
                isActive ? 'admin-sidebar-link active' : 'admin-sidebar-link'
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}