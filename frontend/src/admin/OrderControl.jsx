import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import styles from './OrderControl.module.css';
import { Clock, Power, MessageSquare, Globe, CheckCircle2, AlertCircle } from 'lucide-react';

const OrderControl = () => {
  const [settings, setSettings] = useState({
    orders_enabled: true,
    start_time: '09:00',
    end_time: '21:00',
    timezone: 'Asia/Kolkata',
    pause_message: 'We are currently not accepting orders. Please check back later.'
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('admin_order_control')
        .select('*')
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // Table empty, insert default
          const { data: newData, error: insertError } = await supabase
            .from('admin_order_control')
            .insert([settings])
            .select()
            .single();
          
          if (!insertError) setSettings(newData);
        } else {
          console.error('Error fetching settings:', error);
          const msg = error.code === '42P01' 
            ? 'Table "admin_order_control" not found. Please create it in Supabase.'
            : 'Failed to load settings';
          setStatus({ type: 'error', message: msg });
        }
      } else if (data) {
        // Format time to HH:mm for input[type="time"]
        setSettings({
          ...data,
          start_time: data.start_time.substring(0, 5),
          end_time: data.end_time.substring(0, 5)
        });
      }
    } catch (err) {
      console.error('Fetch settings catch:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setStatus({ type: '', message: '' });

      const { error } = await supabase
        .from('admin_order_control')
        .update({
          orders_enabled: settings.orders_enabled,
          start_time: settings.start_time,
          end_time: settings.end_time,
          timezone: settings.timezone,
          pause_message: settings.pause_message,
          updated_at: new Date().toISOString()
        })
        .eq('id', settings.id);

      if (error) throw error;

      setStatus({ type: 'success', message: 'Order intake settings saved successfully!' });
      setTimeout(() => setStatus({ type: '', message: '' }), 3000);
    } catch (err) {
      console.error('Save settings error:', err);
      setStatus({ type: 'error', message: 'Failed to save settings: ' + err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setSettings(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  if (loading) return <div className={styles.container}>Loading order control settings...</div>;

  return (
    <div className={styles.container}>
      <div className={styles.title}>
        <div className={styles.titleGroup}>
          <Power size={22} color="#ea580c" />
          <span>Order Intake Control</span>
        </div>

        <span className={`${styles.statusHeaderBadge} ${settings.orders_enabled ? styles.active : styles.closed}`}>
          {settings.orders_enabled ? '🟢 ACCEPTING ORDERS' : '🔴 ORDERS CLOSED'}
        </span>
      </div>

      <div className={styles.grid}>
        <div className={styles.formGroup}>
          <label>Order Intake Switch</label>
          <div className={styles.toggleContainer}>
            <label className={styles.switch}>
              <input
                type="checkbox"
                name="orders_enabled"
                checked={settings.orders_enabled}
                onChange={handleChange}
              />
              <span className={styles.slider}></span>
            </label>
            <span style={{ color: settings.orders_enabled ? '#10b981' : '#ef4444', fontWeight: 800, fontSize: '0.9rem' }}>
              {settings.orders_enabled ? 'Enabled' : 'Disabled'}
            </span>
          </div>
        </div>

        <div className={styles.formGroup}>
          <label><Globe size={16} /> Operating Timezone</label>
          <select 
            name="timezone" 
            value={settings.timezone} 
            onChange={handleChange}
            className={styles.select}
          >
            <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
            <option value="UTC">UTC (Coordinated Universal Time)</option>
          </select>
        </div>

        <div className={styles.formGroup}>
          <label><Clock size={16} /> Daily Start Time</label>
          <input
            type="time"
            name="start_time"
            value={settings.start_time}
            onChange={handleChange}
            className={styles.input}
          />
        </div>

        <div className={styles.formGroup}>
          <label><Clock size={16} /> Daily End Time</label>
          <input
            type="time"
            name="end_time"
            value={settings.end_time}
            onChange={handleChange}
            className={styles.input}
          />
        </div>
      </div>

      <div className={styles.formGroup} style={{ marginTop: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label><MessageSquare size={16} /> Pause Notice Message (Displayed to users when intake is paused)</label>
          <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{(settings.pause_message || '').length} characters</span>
        </div>
        <textarea
          name="pause_message"
          value={settings.pause_message}
          onChange={handleChange}
          className={styles.textarea}
          placeholder="Enter custom pause message displayed on frontend..."
        />
      </div>

      <div className={styles.actions}>
        <button 
          onClick={handleSave} 
          disabled={saving}
          className={styles.saveButton}
        >
          {saving ? 'Saving Changes...' : 'Save Intake Settings'}
        </button>
      </div>

      {status.message && (
        <div className={`${styles.statusMessage} ${styles[status.type]}`}>
          {status.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{status.message}</span>
        </div>
      )}
    </div>
  );
};

export default OrderControl;
