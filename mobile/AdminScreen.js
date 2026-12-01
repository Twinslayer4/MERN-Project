import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, Text, View } from 'react-native';
import { deleteAdminUser, getAdminUser, listAdminUsers, setAdminUserRole } from './api.mjs';
import { Button, Field } from './FormControls';
import { WorkspaceHeading } from './WorkspaceHeading';

const username = user => [user.firstName, user.lastName].filter(Boolean).join(' ') || user.login;

export function AdminScreen({ styles, colors, session }) {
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
        const updatedUser = await setAdminUserRole(token, user._id, role);
        setSelected(current => current?._id === user._id ? updatedUser : current);
        setAttempt(value => value + 1);
      }) },
    ]);
  }

  function confirmDelete(user) {
    Alert.alert('Delete account?', `Permanently delete ${username(user)} and their applications?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete account', style: 'destructive', onPress: () => run(async () => {
        await deleteAdminUser(token, user._id);
        setSelected(current => current?._id === user._id ? null : current);
        setAttempt(value => value + 1);
      }) },
    ]);
  }

  const disabled = busy || loading;
  return <View style={styles.workspacePage}>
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
    {data && !loading && <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{data.total} {data.total === 1 ? 'user' : 'users'}</Text>
      {!data.users.length && <Text style={styles.bodyText}>No accounts match your search.</Text>}
      {data.users.map(user => {
        const name = username(user);
        const showDetails = selected?._id === user._id;
        const viewAction = showDetails ? 'Hide' : 'View';
        const roleAction = user.role === 'admin' ? 'Demote' : 'Promote';

        return <View key={user._id} style={[styles.detail, styles.adminAccount]}>
          <Text style={styles.overviewCompany}>{name}</Text>
          <Text style={styles.bodyText}>{user.login} · {user.role}</Text>
          <View style={styles.adminActions}>
            <Button styles={styles} secondary title={viewAction} accessibilityLabel={`${viewAction} details for ${name}`}
              expanded={showDetails} disabled={busy} onPress={() => {
                if (showDetails) setSelected(null);
                else run(async () => setSelected(await getAdminUser(token, user._id)));
              }} />
            {user._id !== session.user._id && <>
              <Button styles={styles} secondary title={roleAction} accessibilityLabel={`${roleAction} ${name}`}
                disabled={disabled} onPress={() => confirmRole(user)} />
              <Button styles={styles} danger title="Delete" accessibilityLabel={`Delete account for ${name}`}
                disabled={disabled} onPress={() => confirmDelete(user)} />
            </>}
          </View>
          {showDetails && <View style={styles.card}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Account details</Text>
            <Text style={styles.overviewCompany}>{username(selected)}</Text>
            <Text style={styles.bodyText}>{selected.login} · {selected.role}</Text>
            <Text style={styles.bodyText}>{selected.email || 'No email provided'}</Text>
            <Text style={styles.bodyText}>Account ID · {selected._id}</Text>
            <Button styles={styles} secondary title="Close" disabled={busy} onPress={() => setSelected(null)} />
          </View>}
        </View>;
      })}
      {data.total > data.limit && <>
        <Text style={styles.bodyText}>Page {page} of {Math.ceil(data.total / data.limit)}</Text>
        <Button styles={styles} secondary title="Previous page" disabled={disabled || page <= 1} onPress={() => setPage(value => value - 1)} />
        <Button styles={styles} secondary title="Next page" disabled={disabled || page * data.limit >= data.total} onPress={() => setPage(value => value + 1)} />
      </>}
    </View>}
  </View>;
}
