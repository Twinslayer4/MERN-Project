import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Text, View } from 'react-native';
import { createJobAlert, deleteJobAlert, deleteMatchedJob, loadAlerts, markAlertRead, searchJobMatches } from './api.mjs';
import { upcomingInterviews } from './calendar.mjs';
import { InterviewRow } from './CalendarScreen';
import { Button, Choices, Field } from './FormControls';
import { getPostingUrl } from './postingUrl.mjs';
import { WorkspaceHeading } from './WorkspaceHeading';

const frequencies = [['instant', 'Instant'], ['daily', 'Daily'], ['weekly', 'Weekly']];
const sevenDays = 7 * 24 * 60 * 60 * 1000;

export function AlertsScreen({ active, styles, colors, token, calendar, now, onOpenCalendar, onOpenApplications }) {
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
  const revision = useRef(0);

  useEffect(() => {
    if (!token || !active) return;
    let current = true;
    const startedAt = revision.current;
    setLoading(true);
    setError('');
    loadAlerts(token).then(result => {
      if (current && !pending.current && startedAt === revision.current) setData(result);
    })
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
    finally { revision.current += 1; pending.current = false; setBusy(''); }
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
        setNotice('Job alert deleted.');
      }) },
    ]);
  }

  function removeMatch(job) {
    Alert.alert('Remove matched job?', 'This job may appear again in a future search.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => run('remove-match', async () => {
        await deleteMatchedJob(token, job._id);
        setData(current => ({ ...current, matchedJobs: current.matchedJobs.filter(item => item._id !== job._id) }));
        setNotice('Matched job removed.');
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
      const count = result.totalNewMatches;
      setNotice(count ? `${count} new ${count === 1 ? 'match' : 'matches'}.` : 'No new job matches.');
    });
  }

  function refresh() {
    setNotice('');
    setAttempt(value => value + 1);
    calendar.refresh();
  }

  const disabled = Boolean(busy) || loading;
  const upcoming = upcomingInterviews(calendar.interviews ?? [], now, now.getTime() + sevenDays);
  return <View style={styles.workspacePage}>
    <WorkspaceHeading styles={styles} title="Alerts" description="Keep up with interviews and discover new job opportunities." />
    {!token && <Text style={styles.bodyText}>Sign in to save job alerts and see notifications.</Text>}
    {!!token && <Button styles={styles} secondary title="Refresh alerts" disabled={disabled} onPress={refresh} />}
    {loading && <ActivityIndicator accessibilityLabel="Loading alerts" color={colors.accent} />}
    {!!error && <View style={styles.card}>
      <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
    </View>}
    {!!notice && <Text accessibilityLiveRegion="polite" style={styles.link}>{notice}</Text>}
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Upcoming interviews</Text>
      <Text style={styles.bodyText}>Next seven days · local time</Text>
      {calendar.loading && <ActivityIndicator accessibilityLabel="Loading upcoming interviews" color={colors.accent} />}
      {!!calendar.error && <Text accessibilityRole="alert" style={styles.error}>{calendar.error}</Text>}
      {!calendar.loading && !calendar.error && !upcoming.length && <Text style={styles.bodyText}>No interviews scheduled in the next seven days.</Text>}
      {!calendar.error && upcoming.map(interview => (
        <InterviewRow key={interview._id} interview={interview} styles={styles} showDate />
      ))}
      <Button styles={styles} secondary title="View calendar" onPress={onOpenCalendar} />
    </View>
    {data && <>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Notifications</Text>
        <Text style={styles.bodyText}>{data.notifications.filter(item => !item.read).length} unread</Text>
        {!data.notifications.length && <Text style={styles.bodyText}>No notifications yet.</Text>}
        {data.notifications.map(item => <View key={item._id} style={styles.detail}>
          <Text style={styles.overviewCompany}>{item.title}</Text>
          <Text style={styles.bodyText}>{item.description}</Text>
          {Number.isFinite(Date.parse(item.createdAt)) && <Text style={styles.bodyText}>{new Date(item.createdAt).toLocaleString()}</Text>}
          {item.type === 'interview' && <Button styles={styles} secondary title="View calendar" onPress={onOpenCalendar} />}
          {item.type === 'follow-up' && <Button styles={styles} secondary title="View applications" onPress={onOpenApplications} />}
          {!item.read && <Button styles={styles} secondary title="Mark as read" disabled={disabled} onPress={() => markRead(item)} />}
        </View>)}
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Create job alert</Text>
        <Field styles={styles} colors={colors} label="Role" value={role} onChangeText={setRole} maxLength={200} editable={!disabled} />
        <Field styles={styles} colors={colors} label="Location" value={location} onChangeText={setLocation} maxLength={200} editable={!disabled} />
        <Text style={styles.label}>Preferred frequency</Text>
        <Choices styles={styles} label="Frequency" options={frequencies} value={frequency} onChange={setFrequency} disabled={disabled} />
        <Text style={styles.bodyText}>Use Check for job matches to run a search and receive in-app notifications.</Text>
        <Button styles={styles} title={busy === 'save' ? 'Saving…' : 'Save alert'} disabled={disabled || !role.trim() || !location.trim()} onPress={save} />
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Saved job alerts</Text>
        {!data.alerts.length && <Text style={styles.bodyText}>No saved job alerts.</Text>}
        {data.alerts.map(item => <View key={item._id} style={styles.detail}>
          <Text style={styles.overviewCompany}>{item.role}</Text>
          <Text style={styles.bodyText}>{item.location} · {frequencies.find(([id]) => id === item.frequency)?.[1] ?? item.frequency}
            {item.active === false ? ' · Inactive' : ''}</Text>
          <Button styles={styles} secondary title="Delete alert" disabled={disabled} onPress={() => remove(item)} />
        </View>)}
        <Button styles={styles} secondary title={busy === 'search' ? 'Checking…' : 'Check for job matches'}
          disabled={disabled || !data.alerts.some(item => item.active !== false)} onPress={search} />
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Matched jobs</Text>
        {!data.matchedJobs.length && <Text style={styles.bodyText}>No matched jobs yet.</Text>}
        {data.matchedJobs.map(job => {
          const url = getPostingUrl(job.sourceUrl);
          const details = [job.workArrangement, job.salaryRange].filter(value => value && value !== 'Not listed');
          return <View key={job._id} style={styles.detail}>
            <Text style={styles.overviewCompany}>{job.title}</Text>
            <Text style={styles.bodyText}>{job.company} · {job.location}</Text>
            {!!details.length && <Text style={styles.bodyText}>{details.join(' · ')}</Text>}
            {!!url && <Button styles={styles} secondary title="View posting ↗"
              onPress={() => Linking.openURL(url).catch(() => setError('Could not open the job posting.'))} />}
            <Button styles={styles} secondary title="Remove matched job" disabled={disabled} onPress={() => removeMatch(job)} />
          </View>;
        })}
      </View>
    </>}
  </View>;
}
