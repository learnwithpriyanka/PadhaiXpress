import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import styles from './OrderControl.module.css';
import { Clock, Power, MessageSquare, Globe } from 'lucide-react';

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

      setStatus({ type: 'success', message: 'Settings saved successfully' });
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
      <h2 className={styles.title}>
        <Clock size={24} /> Order Acceptance Control
      </h2>

      <div className={styles.grid}>
        <div className={styles.formGroup}>
          <label>Order Intake Status</label>
          <div className={styles.toggleContainer}>
            <span style={{ color: settings.orders_enabled ? '#059669' : '#dc2626', fontWeight: 600 }}>
              {settings.orders_enabled ? 'ENABLED' : 'DISABLED'}
            </span>
            <label className={styles.switch}>
              <input
                type="checkbox"
                name="orders_enabled"
                checked={settings.orders_enabled}
                onChange={handleChange}
              />
              <span className={styles.slider}></span>
            </label>
          </div>
        </div>

        <div className={styles.formGroup}>
          <label><Globe size={16} inline /> Timezone</label>
          <select 
            name="timezone" 
            value={settings.timezone} 
            onChange={handleChange}
            className={styles.select}
          >
            <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
            <option value="UTC">UTC</option>
          </select>
        </div>
      </div>

      <div className={styles.grid}>
        <div className={styles.formGroup}>
          <label><Clock size={16} inline /> Daily Start Time</label>
          <input
            type="time"
            name="start_time"
            value={settings.start_time}
            onChange={handleChange}
            className={styles.input}
          />
        </div>

        <div className={styles.formGroup}>
          <label><Clock size={16} inline /> Daily End Time</label>
          <input
            type="time"
            name="end_time"
            value={settings.end_time}
            onChange={handleChange}
            className={styles.input}
          />
        </div>
      </div>

      <div className={styles.formGroup} style={{ marginTop: '20px' }}>
        <label><MessageSquare size={16} inline /> Pause Message (Shown to users when orders are disabled)</label>
        <textarea
          name="pause_message"
          value={settings.pause_message}
          onChange={handleChange}
          className={styles.textarea}
          placeholder="Enter message to display when ordering is disabled..."
        />
      </div>

      <div className={styles.actions}>
        <button 
          onClick={handleSave} 
          disabled={saving}
          className={styles.saveButton}
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {status.message && (
        <div className={`${styles.statusMessage} ${styles[status.type]}`}>
          {status.message}
        </div>
      )}
    </div>
  );
};

export default OrderControl;
