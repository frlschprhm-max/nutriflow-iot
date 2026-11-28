import { supabase } from '../lib/supabase';

export async function fetchDashboardData() {
  const [sensorsRes, scansRes, actuatorsRes, schedulesRes, settingsRes, fishRes, fishLogsRes] =
    await Promise.all([
      supabase.from('sensor_logs').select('*').order('created_at', { ascending: false }).limit(200),
      supabase.from('wolffia_scans').select('*').order('created_at', { ascending: false }).limit(60),
      supabase.from('actuator_controls').select('*').order('id'),
      supabase.from('schedules').select('*').order('feed_time'),
      supabase.from('settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('fish_inventory').select('*').order('id'),
      supabase.from('fish_logs').select('*').order('created_at', { ascending: false }).limit(50),
    ]);

  const coreErrors = [
    sensorsRes.error,
    scansRes.error,
    actuatorsRes.error,
    schedulesRes.error,
    settingsRes.error,
  ].filter(Boolean);

  const fishSchemaMissing =
    Boolean(fishRes.error) &&
    (fishRes.error.code === '42P01' ||
      (fishRes.error.message && fishRes.error.message.toLowerCase().includes('does not exist')));

  return {
    sensors: sensorsRes.data || [],
    scans: scansRes.data || [],
    actuators: actuatorsRes.data || [],
    schedules: schedulesRes.data || [],
    settings: settingsRes.data || null,
    fishInventory: fishRes.data || [],
    fishLogs: fishLogsRes.data || [],
    fishSchemaMissing,
    schemaMissing: coreErrors.some(
      (e) => e.code === '42P01' || (e.message && e.message.toLowerCase().includes('does not exist'))
    ),
    error: coreErrors[0]?.message || null,
  };
}

export async function updateActuatorState(id, state) {
  const { error } = await supabase
    .from('actuator_controls')
    .update({ state, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function updateSystemSettings(payload) {
  const { error } = await supabase
    .from('settings')
    .upsert({ id: 1, ...payload, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  if (error) {
    // Fallback jika kolom tambahan pada schema.sql terbaru belum dijalankan di Supabase
    if (error.message && (error.message.includes('column') || error.code === 'PGRST204' || error.code === '42703')) {
      const corePayload = {
        id: 1,
        mode: payload.mode,
        sensor_checks_per_day: payload.sensor_checks_per_day,
        sensor_interval_min: payload.sensor_interval_min,
        photo_per_day: payload.photo_per_day,
      };
      const { error: fallbackErr } = await supabase
        .from('settings')
        .upsert(corePayload, { onConflict: 'id' });
      if (fallbackErr) throw fallbackErr;
      return { partial: true };
    }
    throw error;
  }
  return { partial: false };
}

export async function createSchedule({ feed_time, duration_sec, feed_type = 'pelet', label }) {
  const { data, error } = await supabase
    .from('schedules')
    .insert({ feed_time, duration_sec, feed_type, label, enabled: true })
    .select()
    .single();
  if (error) {
    // Fallback jika kolom feed_type belum ditambahkan di schema.sql
    if (error.message && (error.message.includes('feed_type') || error.code === 'PGRST204')) {
      const { data: d2, error: e2 } = await supabase
        .from('schedules')
        .insert({ feed_time, duration_sec, label, enabled: true })
        .select()
        .single();
      if (e2) throw e2;
      return d2;
    }
    throw error;
  }
  return data;
}

export async function toggleScheduleEnabled(id, enabled) {
  const { error } = await supabase.from('schedules').update({ enabled }).eq('id', id);
  if (error) throw error;
}

export async function deleteSchedule(id) {
  const { error } = await supabase.from('schedules').delete().eq('id', id);
  if (error) throw error;
}

export async function requestRemoteCamCapture() {
  const { error } = await supabase
    .from('settings')
    .update({ cam_capture_requested: true })
    .eq('id', 1);
  if (error) throw error;
}

export async function requestRemoteServoTest() {
  const { error } = await supabase
    .from('settings')
    .update({ servo_test_requested: true })
    .eq('id', 1);
  if (error) throw error;
}

export async function requestRemoteFeedServoTest() {
  const { error } = await supabase
    .from('settings')
    .update({ servo_feed_test_requested: true })
    .eq('id', 1);
  if (error) throw error;
}

export async function insertWolffiaScan(scan) {
  const { data, error } = await supabase.from('wolffia_scans').insert(scan).select().single();
  if (error) throw error;
  return data;
}

export async function deleteWolffiaScan(id) {
  const { error } = await supabase.from('wolffia_scans').delete().eq('id', id);
  if (error) throw error;
}

export async function createFishBatch(batch) {
  const { data, error } = await supabase.from('fish_inventory').insert(batch).select().single();
  if (error) throw error;
  return data;
}

export async function updateFishBatch(id, patch) {
  const { error } = await supabase
    .from('fish_inventory')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteFishBatch(id) {
  const { error } = await supabase.from('fish_inventory').delete().eq('id', id);
  if (error) throw error;
}

export async function insertFishLog(entry) {
  const { data, error } = await supabase.from('fish_logs').insert(entry).select().single();
  if (error) throw error;
  return data;
}
