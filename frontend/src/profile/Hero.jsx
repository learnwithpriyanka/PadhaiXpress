import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    User,
    Mail,
    GraduationCap,
    ShieldCheck,
    MapPin,
    Building2,
    Globe,
    Hash,
    Copy,
    Check,
    Pencil,
    Trash2,
    Plus,
    AlertCircle,
    CheckCircle2,
    X,
    Home,
    Sparkles,
    CheckCircle,
    KeyRound
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import './Hero.css';

function Hero() {
    const [profile, setProfile] = useState({
        name: '',
        email: '',
        university_id: '',
        role: '',
        address: ''
    });
    const [addressFields, setAddressFields] = useState({
        street: '',
        city: '',
        state: '',
        pincode: ''
    });
    const [editing, setEditing] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [copiedField, setCopiedField] = useState(null);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [authEmail, setAuthEmail] = useState('');
    const [resetStatus, setResetStatus] = useState(null); // { type: 'success' | 'error', text }
    const [resetSending, setResetSending] = useState(false);
    const [resetCooldown, setResetCooldown] = useState(0); // seconds until resend allowed

    useEffect(() => {
        if (resetCooldown <= 0) return undefined;
        const id = setTimeout(() => setResetCooldown((c) => c - 1), 1000);
        return () => clearTimeout(id);
    }, [resetCooldown]);

    useEffect(() => {
        fetchProfile();
    }, []);

    useEffect(() => {
        if (!showDeleteModal) return;
        const onKey = (e) => { if (e.key === 'Escape') setShowDeleteModal(false); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [showDeleteModal]);

    const fetchProfile = async () => {
        setLoading(true);
        setError('');
        setSuccess('');
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                setError('Not logged in');
                setLoading(false);
                return;
            }
            setAuthEmail(user.email || '');
            try {
                const { data, error } = await supabase
                    .from('users')
                    .select('*')
                    .eq('id', user.id);

                if (error) {
                    setError(error.message);
                } else if (Array.isArray(data)) {
                    if (data.length === 0) {
                        setProfile({ name: '', email: '', university_id: '', role: '', address: '' });
                    } else if (data.length === 1) {
                        setProfile(data[0]);
                        if (data[0].address) {
                            const match = data[0].address.match(/^(.*),\s*(.*),\s*(.*)\s*-\s*(\d{6})$/);
                            if (match) {
                                setAddressFields({ street: match[1], city: match[2], state: match[3], pincode: match[4] });
                            } else {
                                setAddressFields({ street: data[0].address, city: '', state: '', pincode: '' });
                            }
                        } else {
                            setAddressFields({ street: '', city: '', state: '', pincode: '' });
                        }
                    } else {
                        // Multiple rows found for same id — fallback to first row but warn
                        console.warn('Multiple user rows found for id', user.id, 'using the first row.');
                        setProfile(data[0]);
                        if (data[0].address) {
                            const match = data[0].address.match(/^(.*),\s*(.*),\s*(.*)\s*-\s*(\d{6})$/);
                            if (match) {
                                setAddressFields({ street: match[1], city: match[2], state: match[3], pincode: match[4] });
                            } else {
                                setAddressFields({ street: data[0].address, city: '', state: '', pincode: '' });
                            }
                        } else {
                            setAddressFields({ street: '', city: '', state: '', pincode: '' });
                        }
                    }
                } else if (data) {
                    setProfile(data);
                    if (data.address) {
                        // Try to parse address into fields if possible
                        const match = data.address.match(/^(.*),\s*(.*),\s*(.*)\s*-\s*(\d{6})$/);
                        if (match) {
                            setAddressFields({
                                street: match[1],
                                city: match[2],
                                state: match[3],
                                pincode: match[4]
                            });
                        } else {
                            setAddressFields({ street: data.address, city: '', state: '', pincode: '' });
                        }
                    } else {
                        setAddressFields({ street: '', city: '', state: '', pincode: '' });
                    }
                }
            } catch (err) {
                setError('Failed to fetch profile');
            }
        } catch (err) {
            setError('Failed to fetch profile');
        }
        setLoading(false);
    };

    const handleAddressChange = (e) => {
        const { name, value } = e.target;
        setAddressFields(prev => ({ ...prev, [name]: value }));
    };

    const handleAddressSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        const { street, city, state, pincode } = addressFields;
        if (!street || !city || !state || !pincode) {
            setError('All address fields are required.');
            return;
        }
        const addressString = `${street}, ${city}, ${state} - ${pincode}`;
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                setError('Not logged in');
                return;
            }
            const { error: updateError } = await supabase
                .from('users')
                .update({ address: addressString })
                .eq('id', user.id);
            if (updateError) {
                setError(updateError.message);
            } else {
                setSuccess(editing ? 'Address updated successfully!' : 'Address added successfully!');
                setEditing(false);
                // Update locally: refetching here cleared the success
                // message instantly (fetchProfile resets it) and flashed
                // the loading skeleton.
                setProfile(prev => ({ ...prev, address: addressString }));
            }
        } catch (err) {
            setError('Failed to update address');
        }
    };

    const handleEdit = () => {
        setEditing(true);
    };

    const handleDelete = async () => {
        setError('');
        setSuccess('');
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                setError('Not logged in');
                return;
            }
            const { error: updateError } = await supabase
                .from('users')
                .update({ address: null })
                .eq('id', user.id);
            if (updateError) {
                setError(updateError.message);
            } else {
                setSuccess('Address deleted successfully!');
                setAddressFields({ street: '', city: '', state: '', pincode: '' });
                setEditing(false);
                setProfile(prev => ({ ...prev, address: null }));
            }
        } catch (err) {
            setError('Failed to delete address');
        }
    };

    const confirmDelete = async () => {
        setShowDeleteModal(false);
        await handleDelete();
    };

    // Forgot / reset password from Profile: email a Supabase recovery
    // link to the signed-in user's own email. The link lands on
    // /reset-password (must be allowed in Supabase Authentication ->
    // URL Configuration -> Redirect URLs for padhaixpress.in and www).
    const handlePasswordReset = async () => {
        if (resetSending || resetCooldown > 0) return;
        setResetStatus(null);
        setResetSending(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            const email = (user?.email || authEmail || profile.email || '').trim();
            if (!email) {
                setResetStatus({ type: 'error', text: 'We could not find your account email. Please sign in again and try.' });
                return;
            }
            const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: `${window.location.origin}/reset-password`,
            });
            if (error) {
                setResetStatus({ type: 'error', text: error.message || 'There was a problem sending the reset link. Please try again.' });
            } else {
                setResetCooldown(30);
                setResetStatus({
                    type: 'success',
                    text: `Password reset link sent to ${email}. Please check your inbox (and spam folder), open the link, and set your new password.`,
                });
            }
        } catch (err) {
            setResetStatus({ type: 'error', text: 'This looks like a network problem. Please check your connection and try again.' });
        } finally {
            setResetSending(false);
        }
    };

    const getInitials = (name) => {
        if (!name) return 'U';
        const parts = name.trim().split(/\s+/);
        if (parts.length >= 2) {
            return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
        }
        return name.slice(0, 2).toUpperCase();
    };

    const handleCopy = (text, fieldName) => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        setCopiedField(fieldName);
        setTimeout(() => {
            setCopiedField(null);
        }, 2000);
    };

    const isAddressPresent = Boolean(profile.address && profile.address.trim() !== '');

    if (loading) {
        return (
            <div className="px-profile-page-root">
                <div className="px-profile-container">
                    <div className="px-profile-skeleton-header">
                        <div className="px-profile-sk-pill"></div>
                        <div className="px-profile-sk-title"></div>
                        <div className="px-profile-sk-subtitle"></div>
                    </div>

                    <div className="px-profile-sk-card">
                        <div className="px-profile-sk-avatar"></div>
                        <div className="px-profile-sk-name"></div>
                        <div className="px-profile-sk-badge"></div>
                        
                        <div className="px-profile-sk-grid">
                            {[1, 2, 3, 4].map(n => (
                                <div key={n} className="px-profile-sk-item"></div>
                            ))}
                        </div>
                    </div>

                    <div className="px-profile-sk-card">
                        <div className="px-profile-sk-title" style={{ width: '200px' }}></div>
                        <div className="px-profile-sk-item" style={{ height: '100px' }}></div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="px-profile-page-root">
            {/* Ambient Background Decorative Spheres */}
            <div className="px-profile-bg-ambient">
                <div className="px-profile-sphere px-profile-sphere-1"></div>
                <div className="px-profile-sphere px-profile-sphere-2"></div>
                <div className="px-profile-sphere px-profile-sphere-3"></div>
            </div>

            <main className="px-profile-container">
                {/* Header Section */}
                <motion.header 
                    className="px-profile-header"
                    initial={{ opacity: 0, y: -15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                >
                    <div className="px-profile-header-badge">
                        <User size={15} />
                        <span>My Profile</span>
                    </div>

                    <h1 className="px-profile-header-title">My Profile</h1>
                    <p className="px-profile-header-subtitle">
                        Manage your account, personal information, and delivery addresses.
                    </p>
                </motion.header>

                {/* Status Messages */}
                <AnimatePresence>
                    {error && (
                        <motion.div 
                            className="px-profile-alert alert-error"
                            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                            animate={{ opacity: 1, height: 'auto', marginBottom: 24 }}
                            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                            role="alert"
                        >
                            <div className="px-profile-alert-content">
                                <AlertCircle size={20} />
                                <span>{error}</span>
                            </div>
                            <button className="px-profile-alert-dismiss" onClick={() => setError('')} aria-label="Dismiss error">
                                <X size={16} />
                            </button>
                        </motion.div>
                    )}

                    {success && (
                        <motion.div 
                            className="px-profile-alert alert-success"
                            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                            animate={{ opacity: 1, height: 'auto', marginBottom: 24 }}
                            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                            role="alert"
                        >
                            <div className="px-profile-alert-content">
                                <CheckCircle2 size={20} />
                                <span>{success}</span>
                            </div>
                            <button className="px-profile-alert-dismiss" onClick={() => setSuccess('')} aria-label="Dismiss message">
                                <X size={16} />
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Main Profile Card */}
                <motion.section 
                    className="px-profile-card"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.1 }}
                >
                    {/* Top Avatar Banner */}
                    <div className="px-profile-card-top">
                        <div className="px-profile-avatar-box">
                            <div className="px-profile-avatar-ring">
                                <div className="px-profile-avatar-inner">
                                    <span className="px-profile-avatar-initials">
                                        {getInitials(profile.name)}
                                    </span>
                                </div>
                            </div>
                            {/* Online Indicator */}
                            <div className="px-profile-online-dot" title="Active now">
                                <span className="px-profile-online-pulse"></span>
                            </div>
                        </div>

                        <div className="px-profile-user-summary">
                            <h2 className="px-profile-user-name">
                                {profile.name || 'User Profile'}
                            </h2>
                            
                            <div className="px-profile-badges-row">
                                {/* Role Badge */}
                                <span className={`px-profile-role-badge ${profile.role?.toLowerCase() === 'admin' ? 'role-admin' : 'role-student'}`}>
                                    {profile.role?.toLowerCase() === 'admin' ? (
                                        <>
                                            <ShieldCheck size={14} />
                                            <span>Admin</span>
                                        </>
                                    ) : (
                                        <>
                                            <GraduationCap size={14} />
                                            <span>{profile.role || 'Student'}</span>
                                        </>
                                    )}
                                </span>

                                <span className="px-profile-status-pill">
                                    <Sparkles size={13} />
                                    <span>Verified Account</span>
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="px-profile-divider"></div>

                    {/* Profile Information Cards Grid */}
                    <div className="px-profile-info-grid">
                        {/* 1. Full Name */}
                        <motion.div 
                            className="px-profile-info-item"
                            whileHover={{ y: -3 }}
                            transition={{ duration: 0.2 }}
                        >
                            <div className="px-profile-icon-box icon-purple">
                                <User size={22} />
                            </div>
                            <div className="px-profile-info-content">
                                <span className="px-profile-info-label">Full Name</span>
                                <span className="px-profile-info-value">{profile.name || 'Not provided'}</span>
                            </div>
                        </motion.div>

                        {/* 2. Email Address */}
                        <motion.div 
                            className="px-profile-info-item"
                            whileHover={{ y: -3 }}
                            transition={{ duration: 0.2 }}
                        >
                            <div className="px-profile-icon-box icon-blue">
                                <Mail size={22} />
                            </div>
                            <div className="px-profile-info-content">
                                <span className="px-profile-info-label">Email Address</span>
                                <span className="px-profile-info-value" title={profile.email}>
                                    {profile.email || 'Not provided'}
                                </span>
                            </div>
                            {profile.email && (
                                <button 
                                    className="px-profile-copy-btn" 
                                    onClick={() => handleCopy(profile.email, 'email')}
                                    aria-label="Copy email address"
                                    title={copiedField === 'email' ? 'Copied!' : 'Copy Email'}
                                >
                                    {copiedField === 'email' ? (
                                        <Check size={16} className="text-emerald-500" />
                                    ) : (
                                        <Copy size={16} />
                                    )}
                                    {copiedField === 'email' && <span className="px-profile-tooltip">Copied!</span>}
                                </button>
                            )}
                        </motion.div>

                        {/* 3. University ID */}
                        <motion.div 
                            className="px-profile-info-item"
                            whileHover={{ y: -3 }}
                            transition={{ duration: 0.2 }}
                        >
                            <div className="px-profile-icon-box icon-indigo">
                                <GraduationCap size={22} />
                            </div>
                            <div className="px-profile-info-content">
                                <span className="px-profile-info-label">University ID</span>
                                <span className="px-profile-info-value">{profile.university_id || 'N/A'}</span>
                            </div>
                            {profile.university_id && (
                                <button 
                                    className="px-profile-copy-btn" 
                                    onClick={() => handleCopy(profile.university_id, 'university_id')}
                                    aria-label="Copy University ID"
                                    title={copiedField === 'university_id' ? 'Copied!' : 'Copy University ID'}
                                >
                                    {copiedField === 'university_id' ? (
                                        <Check size={16} className="text-emerald-500" />
                                    ) : (
                                        <Copy size={16} />
                                    )}
                                    {copiedField === 'university_id' && <span className="px-profile-tooltip">Copied!</span>}
                                </button>
                            )}
                        </motion.div>

                        {/* 4. Role */}
                        <motion.div 
                            className="px-profile-info-item"
                            whileHover={{ y: -3 }}
                            transition={{ duration: 0.2 }}
                        >
                            <div className="px-profile-icon-box icon-emerald">
                                <ShieldCheck size={22} />
                            </div>
                            <div className="px-profile-info-content">
                                <span className="px-profile-info-label">Account Role</span>
                                <span className="px-profile-info-value text-capitalize">{profile.role || 'Student'}</span>
                            </div>
                        </motion.div>
                    </div>
                </motion.section>

                {/* Address Section */}
                <motion.section 
                    className="px-profile-address-card"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.2 }}
                >
                    <div className="px-profile-address-header">
                        <div className="px-profile-address-title-group">
                            <div className="px-profile-address-icon-box">
                                <MapPin size={22} />
                            </div>
                            <div>
                                <div className="px-profile-address-title-row">
                                    <h2 className="px-profile-address-title">Saved Addresses</h2>
                                    <span className="px-profile-address-badge">
                                        {isAddressPresent ? '1 Address' : '0 Addresses'}
                                    </span>
                                </div>
                                <p className="px-profile-address-desc">
                                    Manage your primary delivery locations for seamless order processing.
                                </p>
                            </div>
                        </div>

                        {!editing && isAddressPresent && (
                            <button 
                                onClick={handleEdit} 
                                className="px-profile-btn-edit-header"
                                aria-label="Edit saved address"
                            >
                                <Pencil size={16} />
                                <span>Edit Address</span>
                            </button>
                        )}
                    </div>

                    {/* Address Form or Address Display or Empty State */}
                    {editing ? (
                        <motion.form 
                            onSubmit={handleAddressSubmit} 
                            className="px-profile-form-container"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                        >
                            <h3 className="px-profile-form-heading">
                                {isAddressPresent ? 'Update Delivery Address' : 'Add Delivery Address'}
                            </h3>

                            <div className="px-profile-form-grid">
                                <div className="px-profile-form-group col-span-2">
                                    <label className="px-profile-field-label" htmlFor="street">
                                        <Home size={15} />
                                        <span>Street Address</span>
                                    </label>
                                    <input
                                        id="street"
                                        type="text"
                                        name="street"
                                        autoComplete="street-address"
                                        placeholder="Enter street, apartment, or hostel details"
                                        value={addressFields.street}
                                        onChange={handleAddressChange}
                                        required
                                        className="px-profile-input"
                                    />
                                </div>

                                <div className="px-profile-form-group">
                                    <label className="px-profile-field-label" htmlFor="city">
                                        <Building2 size={15} />
                                        <span>City</span>
                                    </label>
                                    <input
                                        id="city"
                                        type="text"
                                        name="city"
                                        autoComplete="address-level2"
                                        placeholder="Enter city"
                                        value={addressFields.city}
                                        onChange={handleAddressChange}
                                        required
                                        className="px-profile-input"
                                    />
                                </div>

                                <div className="px-profile-form-group">
                                    <label className="px-profile-field-label" htmlFor="state">
                                        <Globe size={15} />
                                        <span>State</span>
                                    </label>
                                    <input
                                        id="state"
                                        type="text"
                                        name="state"
                                        autoComplete="address-level1"
                                        placeholder="Enter state"
                                        value={addressFields.state}
                                        onChange={handleAddressChange}
                                        required
                                        className="px-profile-input"
                                    />
                                </div>

                                <div className="px-profile-form-group">
                                    <label className="px-profile-field-label" htmlFor="pincode">
                                        <Hash size={15} />
                                        <span>PIN Code</span>
                                    </label>
                                    <input
                                        id="pincode"
                                        type="text"
                                        name="pincode"
                                        autoComplete="postal-code"
                                        inputMode="numeric"
                                        placeholder="Enter 6-digit PIN code"
                                        value={addressFields.pincode}
                                        onChange={handleAddressChange}
                                        required
                                        className="px-profile-input"
                                    />
                                </div>
                            </div>

                            <div className="px-profile-form-actions">
                                <button type="submit" className="px-profile-btn-submit">
                                    <Check size={18} />
                                    <span>{isAddressPresent ? 'Update Address' : 'Save Address'}</span>
                                </button>
                                
                                {editing && (
                                    <button 
                                        type="button" 
                                        onClick={() => setEditing(false)} 
                                        className="px-profile-btn-cancel"
                                    >
                                        <X size={18} />
                                        <span>Cancel</span>
                                    </button>
                                )}
                            </div>
                        </motion.form>
                    ) : isAddressPresent ? (
                        <div className="px-profile-address-display">
                            <motion.div 
                                className="px-profile-address-item-card"
                                whileHover={{ y: -2 }}
                                transition={{ duration: 0.2 }}
                            >
                                <div className="px-profile-address-card-top">
                                    <div className="px-profile-default-tag">
                                        <CheckCircle size={14} />
                                        <span>Default Delivery Address</span>
                                    </div>
                                    
                                    <div className="px-profile-address-actions">
                                        <button 
                                            onClick={handleEdit} 
                                            className="px-profile-action-btn action-edit" 
                                            title="Edit Address"
                                            aria-label="Edit address"
                                        >
                                            <Pencil size={16} />
                                        </button>
                                        
                                        <button 
                                            onClick={() => setShowDeleteModal(true)} 
                                            className="px-profile-action-btn action-delete" 
                                            title="Delete Address"
                                            aria-label="Delete address"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>

                                <div className="px-profile-address-details-grid">
                                    <div className="px-profile-detail-item col-span-2">
                                        <div className="px-profile-detail-icon">
                                            <MapPin size={16} />
                                        </div>
                                        <div>
                                            <span className="px-profile-detail-label">Address</span>
                                            <p className="px-profile-detail-value">{addressFields.street || profile.address}</p>
                                        </div>
                                    </div>

                                    {addressFields.city && (
                                        <div className="px-profile-detail-item">
                                            <div className="px-profile-detail-icon">
                                                <Building2 size={16} />
                                            </div>
                                            <div>
                                                <span className="px-profile-detail-label">City</span>
                                                <p className="px-profile-detail-value">{addressFields.city}</p>
                                            </div>
                                        </div>
                                    )}

                                    {addressFields.state && (
                                        <div className="px-profile-detail-item">
                                            <div className="px-profile-detail-icon">
                                                <Globe size={16} />
                                            </div>
                                            <div>
                                                <span className="px-profile-detail-label">State</span>
                                                <p className="px-profile-detail-value">{addressFields.state}</p>
                                            </div>
                                        </div>
                                    )}

                                    {addressFields.pincode && (
                                        <div className="px-profile-detail-item">
                                            <div className="px-profile-detail-icon">
                                                <Hash size={16} />
                                            </div>
                                            <div>
                                                <span className="px-profile-detail-label">Pincode</span>
                                                <p className="px-profile-detail-value">{addressFields.pincode}</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        </div>
                    ) : (
                        /* Empty State */
                        <div className="px-profile-empty-state">
                            <div className="px-profile-empty-icon-box">
                                <MapPin size={36} />
                            </div>
                            <h3 className="px-profile-empty-title">No saved addresses</h3>
                            <p className="px-profile-empty-desc">
                                You haven't set a delivery address yet. Add your primary shipping address for faster checkout.
                            </p>
                            <button 
                                onClick={() => setEditing(true)} 
                                className="px-profile-btn-add-first"
                            >
                                <Plus size={18} />
                                <span>Add Address</span>
                            </button>
                        </div>
                    )}
                </motion.section>

                {/* Account Security / Forgot Password Section */}
                <motion.section
                    className="px-profile-address-card"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.3 }}
                    aria-labelledby="px-profile-security-title"
                >
                    <div className="px-profile-address-header">
                        <div className="px-profile-address-title-group">
                            <div className="px-profile-address-icon-box">
                                <KeyRound size={22} />
                            </div>
                            <div>
                                <div className="px-profile-address-title-row">
                                    <h2 id="px-profile-security-title" className="px-profile-address-title">Forgot / Reset Password</h2>
                                </div>
                                <p className="px-profile-address-desc">
                                    Forgot your password, or want to change it? We will email a secure
                                    password reset link to {authEmail || profile.email || 'your account email'}.
                                    Open the link and set your new password.
                                </p>
                            </div>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handlePasswordReset}
                        disabled={resetSending || resetCooldown > 0}
                        className="px-profile-btn-submit"
                        aria-describedby={resetStatus ? 'px-profile-reset-status' : undefined}
                    >
                        <KeyRound size={18} />
                        <span>
                            {resetSending
                                ? 'Sending reset link…'
                                : resetCooldown > 0
                                    ? `Resend reset link in ${resetCooldown}s`
                                    : 'Send Password Reset Link'}
                        </span>
                    </button>

                    {resetStatus && (
                        <div
                            id="px-profile-reset-status"
                            className={`px-profile-alert ${resetStatus.type === 'error' ? 'alert-error' : 'alert-success'}`}
                            style={{ marginTop: 16 }}
                            role={resetStatus.type === 'error' ? 'alert' : 'status'}
                        >
                            <div className="px-profile-alert-content">
                                {resetStatus.type === 'error' ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}
                                <span>{resetStatus.text}</span>
                            </div>
                        </div>
                    )}
                </motion.section>
            </main>

            {/* Confirmation Dialog for Address Delete */}
            <AnimatePresence>
                {showDeleteModal && (
                    <div className="px-profile-modal-overlay">
                        <motion.div 
                            className="px-profile-dialog-box"
                            initial={{ opacity: 0, scale: 0.95, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 10 }}
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="px-profile-delete-title"
                        >
                            <div className="px-profile-dialog-header">
                                <div className="px-profile-dialog-icon">
                                    <AlertCircle size={24} />
                                </div>
                                <div>
                                    <h3 id="px-profile-delete-title" className="px-profile-dialog-title">
                                        Delete Saved Address
                                    </h3>
                                    <p className="px-profile-dialog-msg">
                                        Are you sure you want to delete this address? You will need to enter a new address for future purchases.
                                    </p>
                                </div>
                            </div>
                            <div className="px-profile-dialog-actions">
                                <button 
                                    className="px-profile-dialog-btn-cancel" 
                                    onClick={() => setShowDeleteModal(false)}
                                >
                                    Cancel
                                </button>
                                <button 
                                    className="px-profile-dialog-btn-confirm" 
                                    onClick={confirmDelete}
                                >
                                    Delete Address
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}

export default Hero;