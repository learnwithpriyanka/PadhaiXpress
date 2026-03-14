import { supabase } from '../supabaseClient';

/**
 * Checks if orders are currently enabled based on admin settings and time window.
 * @returns {Promise<{enabled: boolean, settings: object, nextOpenTime: Date | null}>}
 */
export const checkOrderStatus = async () => {
  try {
    const { data: settings, error } = await supabase
      .from('admin_order_control')
      .select('*')
      .single();

    if (error || !settings) {
      return { enabled: true, settings: null }; // Default to enabled if settings can't be fetched
    }

    if (!settings.orders_enabled) {
      return { enabled: false, settings };
    }

    const now = new Date();
    // Convert current time to the configured timezone if necessary
    // For simplicity, we'll use the browser's local time but compare with HH:mm strings
    // In a production app, you might want to use a library like luxon or date-fns-tz
    
    const currentTimeStr = now.toLocaleTimeString('en-US', { 
      hour12: false, 
      hour: '2-digit', 
      minute: '2-digit',
      timeZone: settings.timezone 
    });

    const isWithinWindow = currentTimeStr >= settings.start_time && currentTimeStr <= settings.end_time;

    let nextOpenTime = null;
    if (!isWithinWindow) {
      nextOpenTime = new Date(now);
      const [startHour, startMinute] = settings.start_time.split(':');
      
      nextOpenTime.setHours(parseInt(startHour), parseInt(startMinute), 0, 0);
      
      if (currentTimeStr > settings.end_time) {
        // Next open time is tomorrow
        nextOpenTime.setDate(nextOpenTime.getDate() + 1);
      }
    }

    return { 
      enabled: isWithinWindow, 
      settings,
      nextOpenTime
    };
  } catch (err) {
    console.error('Error checking order status:', err);
    return { enabled: true, settings: null };
  }
};
