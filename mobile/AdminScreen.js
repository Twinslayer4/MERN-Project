import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, Text, View } from 'react-native';
import { deleteAdminUser, getAdminUser, listAdminUsers, setAdminUserRole } from './api.mjs';
import { Button, Field } from './FormControls';
import { WorkspaceHeading } from './WorkspaceHeading';

const username = user => [user.firstName, user.lastName].filter(Boolean).join(' ') || user.login;

export function AdminScreen({ styles, colors, session, onClose }) {
  const token = session.token;
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    listAdminUsers(token, { page, search }).then(result => {
      if (!current) return;
      const lastPage = Math.max(1, Math.ceil(result.total / result.limit));
      if (page > lastPage) setPage(lastPage);
      else setData(result);
    }).catch(err => { if (current) setError(err.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [token, page, search, attempt]);

  async function run(operation) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try { await operation(); }
    catch (err) { setError(err.message); }
    finally { pending.current = false; setBusy(false); }
  }

  function searchUsers() {
    Keyboard.dismiss();
    setSelected(null);
    setPage(1);
    setSearch(query.trim());
    setAttempt(value => value + 1);
  }

  function confirmRole(user) {
    const role = user.role === 'admin' ? 'user' : 'admin';
    Alert.alert('Change role?', `Change ${username(user)} to ${role}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Change role', onPress: () => run(async () => {
        setSelected(await setAdminUserRole(token, user._id, role));
        setAttempt(value => value + 1);
      }) },
    ]);
  }

  function confirmDelete(user) {
    Alert.alert('Delete account?', `Permanently delete ${username(user)} and their applications?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete account', style: 'destructive', onPress: () => run(async () => {
        await deleteAdminUser(token, user._id);
        setSelected(null);
        setAttempt(value => value + 1);
      }) },
    ]);
  }

  const disabled = busy || loading;
  return <View style={styles.workspacePage}>
    <Button styles={styles} secondary title="← Back to account" onPress={onClose} />
    <WorkspaceHeading styles={styles} title="Admin" description="Search and manage Nextstep accounts." />
    {!!error && <View style={styles.card}>
      <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
      <Button styles={styles} secondary title="Reload users" disabled={disabled} onPress={() => setAttempt(value => value + 1)} />
    </View>}
    <View style={styles.card}>
      <Field styles={styles} colors={colors} label="Search users" placeholder="Name, username, or email"
        value={query} onChangeText={setQuery} onSubmitEditing={searchUsers} autoCapitalize="none" editable={!disabled} returnKeyType="search" />
      <Button styles={styles} title="Search" disabled={disabled} onPress={searchUsers} />
    </View>
    {loading && <ActivityIndicator accessibilityLabel="Loading users" color={colors.accent} />}
    {selected && <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{username(selected)}</Text>
      <Text style={styles.bodyText}>{selected.login} · {selected.role}</Text>
      <Text style={styles.bodyText}>{selected.email || 'No email provided'}</Text>
      <Text style={styles.bodyText}>Account ID · {selected._id}</Text>
      {selected._id !== session.user._id && <>
        <Button styles={styles} secondary title={selected.role === 'admin' ? 'Make user' : 'Make admin'}
          disabled={disabled} onPress={() => confirmRole(selected)} />
        <Button styles={styles} secondary title="Delete account" disabled={disabled} onPress={() => confirmDelete(selected)} />
      </>}
      <Button styles={styles} secondary title="Close user details" onPress={() => setSelected(null)} disabled={busy} />
    </View>}
    {data && !loading && <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{data.total} {data.total === 1 ? 'user' : 'users'}</Text>
      {!data.users.length && <Text style={styles.bodyText}>No accounts match your search.</Text>}
      {data.users.map(user => <View key={user._id} style={styles.detail}>
        <Text style={styles.overviewCompany}>{username(user)}</Text>
        <Text style={styles.bodyText}>{user.login} · {user.role}</Text>
        <Button styles={styles} secondary title={`View ${username(user)}`} disabled={busy}
          onPress={() => run(async () => setSelected(await getAdminUser(token, user._id)))} />
      </View>)}
      {data.total > data.limit && <>
        <Text style={styles.bodyText}>Page {page} of {Math.ceil(data.total / data.limit)}</Text>
        <Button styles={styles} secondary title="Previous page" disabled={disabled || page <= 1} onPress={() => setPage(value => value - 1)} />
        <Button styles={styles} secondary title="Next page" disabled={disabled || page * data.limit >= data.total} onPress={() => setPage(value => value + 1)} />
      </>}
    </View>}
  </View>;
}
