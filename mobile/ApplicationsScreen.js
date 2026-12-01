import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { getApplication, getCompanyInsights, importJob } from './api.mjs';
import { Button, Choices, Field } from './FormControls';
import { InterviewRow } from './CalendarScreen';
import { InterviewForm } from './InterviewForm';
import { Recommendations } from './Recommendations';
import { WorkspaceHeading } from './WorkspaceHeading';
import { getHttpUrl } from './httpUrl.mjs';

export const APPLICATION_STATUSES = [
  ['applied', 'Applied'], ['interviewing', 'Interviewing'], ['offer', 'Offer'], ['rejected', 'Rejected'],
];

const fields = [
  ['company', 'Company', 200], ['jobTitle', 'Job title', 200], ['location', 'Location', 500],
  ['dateApplied', 'Date applied (YYYY-MM-DD)', 10], ['jobDescription', 'Job description', 10000], ['notes', 'Notes', 2000],
];

export function ApplicationRow({ styles, application, onPress }) {
  const status = APPLICATION_STATUSES.find(([id]) => id === application.status)?.[1];
  return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.card, styles.overviewApplication]}>
    <View style={styles.overviewApplicationHeader}>
      <View style={styles.overviewInitial} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={styles.overviewCompany}>{application.company.charAt(0).toUpperCase()}</Text>
      </View>
      <View style={styles.column}>
        <Text style={styles.overviewCompany}>{application.jobTitle}</Text>
        <Text style={styles.bodyText}>{[application.company, application.location].filter(Boolean).join(' · ')}</Text>
      </View>
    </View>
    <View style={styles.overviewNextStep}>
      {!!status && <Text style={[styles.overviewStatus,
        application.status === 'interviewing' && styles.overviewInterviewing,
        application.status === 'offer' && styles.overviewOffer]}>{status}</Text>}
      {!!application.dateApplied && <Text style={styles.bodyText}>{application.dateApplied.slice(0, 10)}</Text>}
    </View>
  </Pressable>;
}

export function ApplicationsScreen({ styles, colors, applications, onOpen, onAdd }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const { items, loading, error, refresh } = applications;
  const query = search.trim().toLowerCase();
  const visible = (items ?? []).filter(application => (
    (filter === 'all' || application.status === filter) &&
    `${application.company} ${application.jobTitle} ${application.location ?? ''}`.toLowerCase().includes(query)
  )).sort((a, b) => {
    const order = (b.dateApplied ?? '').localeCompare(a.dateApplied ?? '');
    switch (sort) {
      case 'oldest': return -order;
      case 'company-asc': return a.company.localeCompare(b.company, undefined, { sensitivity: 'base' }) || order;
      case 'company-desc': return b.company.localeCompare(a.company, undefined, { sensitivity: 'base' }) || order;
      case 'status': return APPLICATION_STATUSES.findIndex(([id]) => id === a.status)
        - APPLICATION_STATUSES.findIndex(([id]) => id === b.status) || order;
      default: return order;
    }
  });

  return <View style={styles.workspacePage}>
    <WorkspaceHeading styles={styles} title="Applications" description="Track and manage your job applications." />
    <Button styles={styles} title="+ Add application" onPress={onAdd} disabled={items === null} />
    <View style={styles.card}>
      <Field styles={styles} colors={colors} label="Search applications" placeholder="Company, role, or location"
        value={search} onChangeText={setSearch} autoCapitalize="none" returnKeyType="search" />
      <Choices styles={styles} label="Filter by status" options={[[ 'all', 'All statuses' ], ...APPLICATION_STATUSES]}
        value={filter} onChange={setFilter} />
      <Choices styles={styles} label="Sort applications" options={[
        ['newest', 'Newest'], ['oldest', 'Oldest'], ['company-asc', 'Company A–Z'],
        ['company-desc', 'Company Z–A'], ['status', 'Status'],
      ]} value={sort} onChange={setSort} />
    </View>
    {!!error && <View style={styles.card}>
      <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
      <Button styles={styles} secondary title="Retry loading applications" onPress={refresh} />
    </View>}
    {loading && items === null && <ActivityIndicator accessibilityLabel="Loading applications" color={colors.accent} />}
    {items && <>
      <Text accessibilityLiveRegion="polite" style={styles.bodyText}>{visible.length} of {items.length} applications</Text>
      {visible.map(application => <ApplicationRow key={application._id} styles={styles} application={application}
        onPress={() => onOpen(application._id)} />)}
      {!visible.length && <Text style={styles.bodyText}>{items.length ? 'No applications match your filters.' : 'No applications yet.'}</Text>}
    </>}
  </View>;
}

function applicationForm(application = {}) {
  return {
    company: application.company ?? '', jobTitle: application.jobTitle ?? '', status: application.status || 'applied',
    location: application.location ?? '', dateApplied: application.dateApplied?.slice(0, 10) ?? '',
    jobUrl: application.jobUrl ?? '', jobDescription: application.jobDescription ?? '', notes: application.notes ?? '',
  };
}

export function ApplicationEditor({ styles, colors, dark, session, id, preview, applications, calendar, onClose, onOpenResumes }) {
  const token = session?.token;
  const [form, setForm] = useState(() => applicationForm(preview));
  const [savedForm, setSavedForm] = useState(() => applicationForm(preview));
  const [loading, setLoading] = useState(Boolean(id && token));
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [postingNotice, setPostingNotice] = useState('');
  const [postingError, setPostingError] = useState('');
  const [descriptionError, setDescriptionError] = useState('');
  const [insights, setInsights] = useState(null);
  const [insightsError, setInsightsError] = useState('');
  const [interview, setInterview] = useState(null);
  const [notice, setNotice] = useState('');
  const pending = useRef(false);
  const editorScroll = useRef(null);
  const descriptionSection = useRef(null);
  const descriptionInput = useRef(null);
  const jobDescription = form.jobDescription.trim();
  const descriptionStatus = !jobDescription ? 'missing' : jobDescription === savedForm.jobDescription ? 'saved' : 'unsaved';
  const postingUrl = getHttpUrl(form.jobUrl);
  const companySource = getHttpUrl(insights?.source);

  useEffect(() => {
    if (!id || !token) return;
    let current = true;
    setLoading(true);
    setLoadError('');
    getApplication(id, token).then(application => {
      if (current) {
        const input = applicationForm(application);
        setForm(input);
        setSavedForm(input);
      }
    }).catch(err => {
      if (current) setLoadError(err.message);
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [id, token, retry]);

  function update(key, value) {
    setForm(current => ({ ...current, [key]: value }));
    if (key === 'company') {
      setInsights(null);
      setInsightsError('');
    }
    if (key === 'jobDescription') setDescriptionError('');
    if (key === 'jobUrl') {
      setPostingNotice('');
      setPostingError('');
    }
    setError('');
    setNotice('');
  }

  async function run(label, operation, reportError = setError) {
    if (pending.current) return;
    pending.current = true;
    setBusy(label);
    reportError('');
    Keyboard.dismiss();
    try { await operation(); }
    catch (err) { reportError(err.message); }
    finally { pending.current = false; setBusy(''); }
  }

  function submit() {
    const { dateApplied, ...input } = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]));
    if (!input.company || !input.jobTitle) return setError('Enter a company and job title.');
    if (input.jobUrl && input.jobUrl !== savedForm.jobUrl && !postingUrl) {
      return setError('Enter a valid HTTP or HTTPS job posting URL.');
    }
    if (dateApplied || (id && savedForm.dateApplied)) {
      const date = new Date(dateApplied);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateApplied) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== dateApplied) {
        return setError('Enter a valid applied date in YYYY-MM-DD format.');
      }
      input.dateApplied = dateApplied;
    }
    const changes = id ? Object.fromEntries(Object.entries(input).filter(([key, value]) => value !== savedForm[key])) : input;
    if (!Object.keys(changes).length) {
      setNotice('No changes to save.');
      return;
    }
    return run('saving', async () => {
      const saved = await applications.save(changes, id);
      if (!id) onClose();
      else {
        const next = applicationForm(saved);
        setForm(next);
        setSavedForm(next);
        setDescriptionError('');
        setNotice('Application updated.');
      }
    });
  }

  function editJobDescription() {
    const scroll = editorScroll.current;
    const section = descriptionSection.current;
    const input = descriptionInput.current;
    const content = scroll?.getInnerViewRef();
    if (!content || !section || !input) return;

    section.measureLayout(content, (_left, top) => {
      if (descriptionSection.current !== section) return;
      scroll.scrollTo({ y: Math.max(0, top - 16), animated: false });
      requestAnimationFrame(() => {
        if (descriptionInput.current === input) input.focus();
      });
    });
  }

  function saveJobDescription() {
    return run('saving-description', async () => {
      const saved = await applications.save({ jobDescription }, id);
      const saveDescription = current => ({ ...current, jobDescription: saved.jobDescription });
      setForm(saveDescription);
      setSavedForm(saveDescription);
    }, setDescriptionError);
  }

  function confirmRemove() {
    Alert.alert('Delete application?', 'This removes the application from your tracker.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => run('deleting', async () => {
        await applications.remove(id);
        onClose();
      }) },
    ]);
  }

  function loadPosting() {
    setPostingNotice('');
    if (!postingUrl) return setPostingError('Enter a valid HTTP or HTTPS job posting URL.');
    return run('importing', async () => {
      const job = await importJob(postingUrl, token);
      const imported = Object.fromEntries(Object.entries({
        company: job.company, jobTitle: job.jobTitle, location: job.location, jobDescription: job.description,
      }).filter(([, value]) => typeof value === 'string' && value.trim()));
      if (!Object.keys(imported).length) throw new Error('No details were found. Enter the posting information manually.');
      setForm(current => ({ ...current, ...imported }));
      if (imported.jobDescription) setDescriptionError('');
      setInsights(null);
      setInsightsError('');
      setPostingNotice(imported.jobDescription ? 'Job details imported. Review them before saving.'
        : 'Job details imported. Add the job description to use tailored resume feedback.');
    }, setPostingError);
  }

  function scheduleInterview() {
    const company = form.company.trim();
    const role = form.jobTitle.trim();
    if (!company || !role) return setError('Enter a company and job title.');
    const startsAt = new Date();
    startsAt.setHours(startsAt.getHours() + 1, 0, 0, 0);
    setInterview({ company, role, startsAt: startsAt.toISOString(), applicationId: id });
  }

  return <ScrollView ref={editorScroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
    <View style={styles.workspacePage}>
      <Button styles={styles} secondary disabled={Boolean(busy)} title="← Back to applications" onPress={onClose} />
      <WorkspaceHeading styles={styles} title={id ? 'Application details' : 'Add application'} />
      {loading && <ActivityIndicator accessibilityLabel="Loading application" color={colors.accent} />}
      {!!loadError && <View style={styles.card}>
        <Text accessibilityRole="alert" style={styles.error}>{loadError}</Text>
        <Button styles={styles} secondary title="Retry loading application" onPress={() => setRetry(value => value + 1)} />
      </View>}
      {!loading && !loadError && <>
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Overview</Text>
          <Field styles={styles} colors={colors} label="Job posting URL" value={form.jobUrl} maxLength={2048}
            editable={!busy} keyboardType="url" autoCapitalize="none" autoCorrect={false} onChangeText={value => update('jobUrl', value)} />
          {token && <Button styles={styles} secondary title={busy === 'importing' ? 'Importing…' : 'Import job details'}
            disabled={Boolean(busy) || !form.jobUrl.trim()} onPress={loadPosting} />}
          {!!postingUrl && <Button styles={styles} secondary title="Open job posting ↗"
            disabled={Boolean(busy)} onPress={() => Linking.openURL(postingUrl).catch(() => setPostingError('Could not open the job posting.'))} />}
          {!!postingError && <Text accessibilityRole="alert" style={styles.error}>{postingError}</Text>}
          {!!postingNotice && <Text accessibilityLiveRegion="polite" style={styles.link}>{postingNotice}</Text>}
          {fields.map(([key, label, maxLength]) => {
            const isJobDescription = key === 'jobDescription';
            const field = <Field key={key} styles={styles} colors={colors} label={label}
              ref={isJobDescription ? descriptionInput : undefined}
              value={form[key]} maxLength={maxLength} multiline={maxLength >= 2000} editable={!busy}
              onChangeText={value => update(key, value)} inputStyle={maxLength >= 2000 && styles.multilineInput} />;
            return isJobDescription
              ? <View key={key} ref={descriptionSection} collapsable={false}>{field}</View>
              : field;
          })}
          <Text style={styles.label}>Status</Text>
          <Choices styles={styles} label="Status" options={APPLICATION_STATUSES} value={form.status}
            onChange={value => update('status', value)} disabled={Boolean(busy)} />
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {!!notice && <Text accessibilityLiveRegion="polite" style={styles.link}>{notice}</Text>}
          <Button styles={styles} title={busy === 'saving' ? 'Saving…' : id ? 'Save changes' : 'Add application'}
            disabled={Boolean(busy)} onPress={submit} />
        </View>
        {Boolean(id && token) && <Recommendations styles={styles} colors={colors} userId={session.user._id} token={token}
          applicationId={id} descriptionStatus={descriptionStatus} descriptionError={descriptionError}
          applicationBusy={Boolean(busy)} savingDescription={busy === 'saving-description'}
          onEditDescription={editJobDescription} onSaveDescription={saveJobDescription}
          onOpenResumes={onOpenResumes} />}
        {Boolean(id && token) && <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Company insights</Text>
          <Button styles={styles} secondary title={busy === 'lookup' ? 'Looking up…' : insights ? 'Refresh company insights' : 'Look up company'}
            disabled={Boolean(busy) || !form.company.trim()}
            onPress={() => run('lookup', async () => setInsights(await getCompanyInsights(form.company.trim(), token)), setInsightsError)} />
          {!!insightsError && <Text accessibilityRole="alert" style={styles.error}>{insightsError}</Text>}
          {insights && <>
            <Text style={styles.overviewCompany}>{insights.name || form.company}</Text>
            <Text style={styles.bodyText}>{insights.description}</Text>
            {!!companySource && <Button styles={styles} secondary title="Read more on Wikipedia ↗"
              onPress={() => Linking.openURL(companySource).catch(() => setInsightsError('Could not open the company source.'))} />}
          </>}
        </View>}
        {Boolean(id) && <>
          <View style={styles.card}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Interviews</Text>
            {calendar.interviews?.filter(item => item.applicationId === id).map(item => (
              <InterviewRow key={item._id} styles={styles} colors={colors} interview={item} showDate onPress={() => setInterview(item)} />
            ))}
            {!!calendar.error && <Text accessibilityRole="alert" style={styles.error}>{calendar.error}</Text>}
            <Button styles={styles} secondary title="Schedule interview" disabled={Boolean(busy)} onPress={scheduleInterview} />
          </View>
          <Button styles={styles} secondary title={busy === 'deleting' ? 'Deleting…' : 'Delete application'}
            disabled={Boolean(busy)} onPress={confirmRemove} />
        </>}
        {interview && <InterviewForm initial={interview} styles={styles} colors={colors} dark={dark}
          onSave={calendar.save} onRemove={calendar.remove} onClose={() => setInterview(null)} />}
      </>}
    </View>
  </ScrollView>;
}
