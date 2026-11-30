import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Text, View } from 'react-native';
import { createJobAlert, deleteJobAlert, loadAlerts, markAlertRead, searchJobMatches } from './api.mjs';
import { Choices } from './ApplicationsScreen';
import { Button, Field } from './FormControls';
import { WorkspaceHeading } from './WorkspaceHeading';

const frequencies = [['instant', 'Instant'], ['daily', 'Daily digest'], ['weekly', 'Weekly digest']];

export function AlertsScreen({ active, styles, colors, token }) {
  const [data, setData] = useState(null);
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('');
  const [frequency, setFrequency] = useState('instant');
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(Boolean(token));
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const pending = useRef(false);

  useEffect(() => {
    if (!token || !active) return;
    let current = true;
    setLoading(true);
    setError('');
    loadAlerts(token).then(result => { if (current && !pending.current) setData(result); })
      .catch(err => { if (current) setError(err.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [token, active, attempt]);

  async function run(label, action) {
    if (pending.current) return;
    pending.current = true;
    setBusy(label);
    setError('');
    setNotice('');
    try { await action(); }
    catch (err) { setError(err.message); }
    finally { pending.current = false; setBusy(''); }
  }

  function save() {
    return run('save', async () => {
      const job = await createJobAlert(token, { role: role.trim(), location: location.trim(), frequency });
      setData(current => ({ ...current, alerts: [job, ...current.alerts] }));
      setRole('');
      setLocation('');
      setNotice('Job alert saved.');
    });
  }

  function remove(job) {
    Alert.alert('Delete job alert?', `${job.role} · ${job.location}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => run('delete', async () => {
        await deleteJobAlert(token, job._id);
        setData(current => ({ ...current, alerts: current.alerts.filter(item => item._id !== job._id) }));
      }) },
    ]);
  }

  function markRead(alert) {
    return run('read', async () => {
      const updated = await markAlertRead(token, alert._id);
      setData(current => ({ ...current, notifications: current.notifications.map(item => item._id === updated._id ? updated : item) }));
    });
  }

  function search() {
    return run('search', async () => {
      const result = await searchJobMatches(token);
      setData(await loadAlerts(token));
      const count = result.searches?.reduce((total, item) => total + (item.newMatches ?? 0), 0) ?? 0;
      setNotice(count ? `${count} new ${count === 1 ? 'match' : 'matches'}.` : 'No new job matches.');
    });
  }

  const disabled = Boolean(busy) || loading;
  return <View style={styles.workspacePage}>
    <WorkspaceHeading styles={styles} title="Alerts" description="Keep up with application activity and new opportunities." />
    {!token && <Text style={styles.bodyText}>Sign in to save job alerts and see notifications.</Text>}
    {loading && <ActivityIndicator accessibilityLabel="Loading alerts" color={colors.accent} />}
    {!!error && <View style={styles.card}>
      <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
      <Button secondary styles={styles} disabled={disabled} title="Reload alerts" onPress={() => setAttempt(value => value + 1)} />
    </View>}
    {!!notice && <Text accessibilityLiveRegion="polite" style={styles.link}>{notice}</Text>}
    {data && <>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Notifications</Text>
        <Text style={styles.bodyText}>{data.notifications.filter(item => !item.read).length} unread</Text>
        {!data.notifications.length && <Text style={styles.bodyText}>No notifications yet.</Text>}
        {data.notifications.map(item => <View key={item._id} style={styles.detail}>
          <Text style={styles.overviewCompany}>{item.title}</Text>
          <Text style={styles.bodyText}>{item.description}</Text>
          {!item.read && <Button styles={styles} secondary title="Mark as read" disabled={disabled} onPress={() => markRead(item)} />}
        </View>)}
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Create job alert</Text>
        <Field styles={styles} colors={colors} label="Role" value={role} onChangeText={setRole} maxLength={200} editable={!disabled} />
        <Field styles={styles} colors={colors} label="Location" value={location} onChangeText={setLocation} maxLength={200} editable={!disabled} />
        <Text style={styles.label}>Frequency</Text>
        <Choices styles={styles} label="Frequency" options={frequencies} value={frequency} onChange={setFrequency} disabled={disabled} />
        <Button styles={styles} title={busy === 'save' ? 'Saving…' : 'Save alert'} disabled={disabled || !role.trim() || !location.trim()} onPress={save} />
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Active alerts</Text>
        {!data.alerts.length && <Text style={styles.bodyText}>No saved job alerts.</Text>}
        {data.alerts.map(item => <View key={item._id} style={styles.detail}>
          <Text style={styles.overviewCompany}>{item.role}</Text>
          <Text style={styles.bodyText}>{item.location} · {frequencies.find(([id]) => id === item.frequency)?.[1]}</Text>
          <Button styles={styles} secondary title="Delete alert" disabled={disabled} onPress={() => remove(item)} />
        </View>)}
        <Button styles={styles} secondary title={busy === 'search' ? 'Checking…' : 'Check for job matches'}
          disabled={disabled || !data.alerts.length} onPress={search} />
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Matched jobs</Text>
        {!data.matchedJobs.length && <Text style={styles.bodyText}>No matched jobs yet.</Text>}
        {data.matchedJobs.map(job => <View key={job._id} style={styles.detail}>
          <Text style={styles.overviewCompany}>{job.title}</Text>
          <Text style={styles.bodyText}>{job.company} · {job.location}</Text>
          {/^https?:\/\//i.test(job.sourceUrl) && <Button styles={styles} secondary title="View posting ↗"
            onPress={() => Linking.openURL(job.sourceUrl).catch(() => setError('Could not open the job posting.'))} />}
        </View>)}
      </View>
    </>}
  </View>;
}
