import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, AppState, BackHandler, Keyboard, KeyboardAvoidingView, Platform, Pressable,
  RefreshControl, ScrollView, Text, View, useColorScheme, useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SecureStore from 'expo-secure-store';
import { useFonts } from 'expo-font';
import Feather from '@expo/vector-icons/Feather';
import { DMSans_400Regular, DMSans_600SemiBold } from '@expo-google-fonts/dm-sans';
import { DMSerifDisplay_400Regular, DMSerifDisplay_400Regular_Italic } from '@expo-google-fonts/dm-serif-display';
import { getProfile, hasApi, onSessionInvalidated, registerAccount, requestAccountEmail, resetAccountPassword, signIn, verifyAccountEmail } from './api.mjs';
import { Button, Field } from './FormControls';
import { AdminScreen } from './AdminScreen';
import { AlertsScreen } from './AlertsScreen';
import { CalendarScreen } from './CalendarScreen';
import { ApplicationEditor, ApplicationsScreen } from './ApplicationsScreen';
import { OverviewScreen } from './OverviewScreen';
import { ResumeSection } from './ResumeSection';
import { WorkspaceHeading } from './WorkspaceHeading';
import { makeStyles, palette } from './theme';
import { useInterviews } from './useInterviews';
import { useApplications } from './useApplications';
import { getAccountToken } from './accountLinks.mjs';

const SESSION_KEY = 'nextstep.mobile.session';
const SAMPLE_USER = {
  firstName: 'Jamie', lastName: 'Demo', login: 'jamie.demo', email: 'jamie@example.com',
};
const WORKSPACE_TABS = [
  ['overview', 'Overview', 'home'],
  ['applications', 'Applications', 'briefcase'],
  ['resumes', 'Resumes', 'file-text'],
  ['calendar', 'Calendar', 'calendar'],
  ['alerts', 'Alerts', 'bell'],
];
const ADMIN_TAB = ['admin', 'Admin', 'shield'];

const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const verificationNotice = delivery => delivery === 'server-log'
  ? 'This local server puts verification links in the Docker API logs. If your account needs verification, copy the latest link and paste it below.'
  : 'If your account needs verification, check your inbox and spam folder for a link.';

function AuthButton({ styles, disabled, ...props }) {
  return <Button {...props} styles={styles} disabled={disabled}
    style={[styles.authSubmit, disabled && styles.authSubmitDisabled]} labelStyle={styles.authSubmitLabel} />;
}

function AuthLink({ styles, title, prefix, disabled, onPress, alignRight }) {
  return (
    <Pressable accessibilityRole="link" accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.authLink, alignRight && styles.authForgotLink, (pressed || disabled) && styles.busy]}>
      <Text style={styles.authLinkText}>{prefix}<Text style={styles.authLinkLabel}>{title}</Text></Text>
    </Pressable>
  );
}

function AuthField({ styles, ...props }) {
  return <Field {...props} styles={styles} labelStyle={styles.authFieldLabel}
    inputStyle={styles.authInput} focusStyle={styles.authInputFocused} />;
}

function AuthFeedback({ styles, error, children }) {
  if (!children) return null;
  return (
    <View style={[styles.authFeedback, error ? styles.authError : styles.authNotice]}>
      <Text accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite"
        style={[styles.bodyText, error ? styles.authErrorText : styles.authNoticeText]}>{children}</Text>
    </View>
  );
}

function AccountEmailScreen({ mode, initialEmail, initialNotice, changeMode, colors, styles }) {
  const verify = mode === 'verify';
  const [email, setEmail] = useState(initialEmail);
  const [tokenInput, setTokenInput] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState('');
  const [requestError, setRequestError] = useState('');
  const [tokenError, setTokenError] = useState('');
  const [notice, setNotice] = useState(initialNotice);

  async function sendEmail() {
    if (busy) return;
    if (!validEmail(email)) return setRequestError('Enter a valid email address.');
    Keyboard.dismiss();
    setBusy('sending');
    setNotice('');
    setRequestError('');
    try {
      const result = await requestAccountEmail(mode, email.trim());
      setNotice(verify ? verificationNotice(result.delivery)
        : result.delivery === 'server-log'
          ? 'If an account uses that email, copy the reset code from the local API logs.'
          : 'If an account uses that email, check your inbox and spam folder for a reset code.');
    } catch (err) {
      setRequestError([404, 405].includes(err.status) ? 'This account service is unavailable.' : err.message);
    } finally {
      setBusy('');
    }
  }

  async function submitToken() {
    if (busy) return;
    const token = getAccountToken(tokenInput, verify ? 'verify-email' : 'reset-password');
    if (!token) {
      return setTokenError(verify ? 'Paste a Nextstep verification link or its token.'
        : 'Paste the complete reset code.');
    }
    if (!verify && password.length < 8) return setTokenError('Use at least 8 characters for your new password.');
    if (!verify && password !== confirmation) return setTokenError('Passwords do not match.');
    Keyboard.dismiss();
    setBusy('submitting');
    setTokenError('');
    try {
      if (verify) await verifyAccountEmail(token);
      else await resetAccountPassword(token, password);
      changeMode('login', '', verify ? 'Email verified. You can now sign in.' : 'Password updated. Sign in with your new password.');
    } catch (err) {
      setTokenError(err.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <View style={[styles.card, styles.authCard]}>
      <Text style={styles.authEyebrow}>Account security</Text>
      <Text accessibilityRole="header" style={styles.authTitle}>{verify ? 'Verify your email.' : 'Forgot password?'}</Text>
      <Text style={styles.authDescription}>{verify
        ? 'Request a link for your account, then paste it below to verify here.'
        : 'Request a reset code by email and paste it here to choose a new password.'}</Text>
      <AuthField styles={styles} colors={colors} label="Email address" value={email} editable={!busy}
        autoComplete="email" keyboardType="email-address" autoCapitalize="none" placeholder="you@example.com"
        onChangeText={value => { setEmail(value); setNotice(''); setRequestError(''); }} />
      <AuthFeedback styles={styles} error>{requestError}</AuthFeedback>
      <AuthButton styles={styles} disabled={Boolean(busy) || !hasApi} onPress={sendEmail}
        title={busy === 'sending' ? 'Sending email…' : verify ? 'Resend verification email' : 'Email reset code'} />
      <AuthFeedback styles={styles}>{notice}</AuthFeedback>
      <AuthField styles={styles} colors={colors} label={verify ? 'Verification link or token' : 'Reset code'}
        value={tokenInput} editable={!busy} autoComplete="off" autoCorrect={false} autoCapitalize="none" maxLength={2048}
        onChangeText={value => { setTokenInput(value); setTokenError(''); }} />
      {!verify && <>
        <AuthField styles={styles} colors={colors} label="New password" password autoComplete="new-password"
          value={password} editable={!busy} autoCapitalize="none" maxLength={72}
          onChangeText={value => { setPassword(value); setTokenError(''); }} />
        <AuthField styles={styles} colors={colors} label="Confirm password" password autoComplete="new-password"
          value={confirmation} editable={!busy} autoCapitalize="none" maxLength={72}
          onChangeText={value => { setConfirmation(value); setTokenError(''); }} />
        <Text style={styles.authFieldHint}>Use at least 8 characters.</Text>
      </>}
      <AuthFeedback styles={styles} error>{tokenError}</AuthFeedback>
      <AuthButton styles={styles} disabled={Boolean(busy) || !hasApi || !tokenInput.trim() || (!verify && (!password || !confirmation))}
        onPress={submitToken} title={busy === 'submitting' ? (verify ? 'Verifying…' : 'Resetting…') : (verify ? 'Verify email' : 'Reset password')} />
      <AuthLink styles={styles} disabled={Boolean(busy)} onPress={() => changeMode('login')} title="← Back to login" />
    </View>
  );
}

function AuthScreen({ mode, changeMode, colors, styles, onSession, onPreview, initialNotice }) {
  const registering = mode === 'register';
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', login: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (key, label, props = {}) => (
    <AuthField colors={colors} styles={styles} label={label} value={form[key]} editable={!busy}
      onChangeText={value => setForm(current => ({ ...current, [key]: value }))} {...props} />
  );

  async function submit() {
    if (busy) return;
    setError('');
    const { password } = form;
    const login = form.login.trim();
    if (!login || !password) return setError('Enter a username and password.');
    const { firstName, lastName, email } = form;
    if (registering && (!firstName.trim() || !lastName.trim() || !validEmail(email))) {
      return setError('Enter your first name, last name, and a valid email address.');
    }
    Keyboard.dismiss();
    setBusy(true);
    try {
      if (registering) {
        const { needsVerification, delivery } = await registerAccount({
          login, password, firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(),
        });
        if (needsVerification) changeMode('verify', email.trim(), verificationNotice(delivery));
        else changeMode('login', '', 'Account created. Sign in to continue.');
      } else {
        await onSession(await signIn({ login, password }));
      }
    } catch (err) {
      if (err.code === 'EMAIL_NOT_VERIFIED') changeMode('verify');
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <View style={[styles.card, styles.authCard]}>
        <Text style={styles.authEyebrow}>{registering ? 'Get started' : 'Welcome back'}</Text>
        <Text accessibilityRole="header" style={styles.authTitle}>{registering ? 'Build your next step.' : 'Pick up where you left off.'}</Text>
        <Text style={styles.authDescription}>{registering ? 'Create your account and keep your job search organized in one place.'
          : 'Sign in to see your applications and keep moving forward.'}</Text>
        <AuthFeedback styles={styles}>{initialNotice}</AuthFeedback>
        {registering && <>
          {field('firstName', 'First name', { autoComplete: 'given-name', placeholder: 'First name' })}
          {field('lastName', 'Last name', { autoComplete: 'family-name', placeholder: 'Last name' })}
        </>}
        {field('login', 'Username', { autoComplete: 'username', autoCapitalize: 'none', autoCorrect: false,
          placeholder: registering ? 'Choose a username' : 'Enter your username' })}
        {registering && field('email', 'Email', { autoComplete: 'email', autoCapitalize: 'none', keyboardType: 'email-address', placeholder: 'you@example.com' })}
        {field('password', 'Password', { password: true, autoComplete: registering ? 'new-password' : 'current-password',
          autoCapitalize: 'none', placeholder: registering ? 'Create a password' : 'Enter your password' })}
        {!registering && hasApi && <AuthLink styles={styles} alignRight disabled={busy}
          onPress={() => changeMode('forgot')} title="Forgot password?" />}
        <AuthFeedback styles={styles} error>{error}</AuthFeedback>
        <AuthButton styles={styles} disabled={busy} onPress={submit}
          title={busy ? (registering ? 'Creating account…' : 'Logging in…') : (registering ? 'Create your account ↗' : 'Sign in to your workspace ↗')} />
        <AuthLink styles={styles} disabled={busy} onPress={() => changeMode(registering ? 'login' : 'register')}
          prefix={registering ? 'Already have an account? ' : 'Don’t have an account? '} title={registering ? 'Sign in' : 'Create one'} />
        {!registering && hasApi && <AuthLink styles={styles} disabled={busy}
          onPress={() => changeMode('verify')} title="Need to verify your email?" />}
      </View>
      {!hasApi && (
        <View style={styles.preview}>
          <Button secondary styles={styles} title="Preview sample workspace" onPress={onPreview} />
        </View>
      )}
    </>
  );
}

function Profile({ styles, user, demo, notice, busy, onRefresh, onSignOut, onClose }) {
  const displayName = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.login || 'Nextstep member';
  const initials = displayName.split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('');
  return (
    <View style={styles.workspacePage}>
      <WorkspaceHeading styles={styles} title="Profile" description={demo ? 'You’re viewing a sample account.' : undefined} />
      <Button secondary styles={styles} title="← Back to workspace" onPress={onClose} />
      <View style={styles.card}>
        <View style={styles.profileHead}>
          <View style={styles.avatar}><Text style={styles.initials}>{initials}</Text></View>
          <View style={styles.column}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>{displayName}</Text>
          </View>
        </View>
        {[[ 'Username', user.login ], [ 'Email', user.email ]].map(([label, value]) => (
          <View key={label} style={styles.detail}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{value || '—'}</Text>
          </View>
        ))}
      </View>
      {!!notice && <Text accessibilityLiveRegion="polite" style={styles.bodyText}>{notice}</Text>}
      {!demo && <Button secondary styles={styles} disabled={busy} title="Refresh profile" onPress={onRefresh} />}
      <Button secondary styles={styles} disabled={busy} title={demo ? 'Back to sign in' : 'Log out'} onPress={onSignOut} />
    </View>
  );
}

function AppHeader({ styles, dark, onToggleTheme, workspace, onAccount }) {
  return (
    <View style={[styles.content, styles.headerContent]}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <View style={[styles.mark, workspace && styles.workspaceMark]}>
            <Text style={[styles.markText, workspace && styles.workspaceHighlightText]}>n↗</Text>
          </View>
          <View style={styles.brandName}>
            <Text style={[styles.wordmark, workspace && styles.workspaceWordmark]}>nextstep</Text>
            {workspace && <Text style={styles.workspaceSubtitle}>Career workspace</Text>}
          </View>
        </View>
        <View style={styles.row}>
          <Pressable accessibilityRole="button" accessibilityLabel={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            style={[styles.themeButton, workspace && styles.workspaceThemeButton]} onPress={onToggleTheme}>
            <Text style={[styles.themeIcon, workspace && styles.workspaceWordmark]}>{dark ? '☀' : '☾'}</Text>
          </Pressable>
          {workspace && <Pressable accessibilityRole="button" accessibilityLabel="Account menu"
            style={[styles.themeButton, styles.workspaceThemeButton]} onPress={onAccount}>
            <Feather name="user" size={19} style={styles.workspaceWordmark} />
          </Pressable>}
        </View>
      </View>
    </View>
  );
}

function WorkspacePanel({ styles, active, children, contentStyle, refreshControl }) {
  return (
    <View style={active ? styles.workspacePanel : styles.hidden} accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}>
      <ScrollView style={styles.workspacePanel} keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, contentStyle]} refreshControl={refreshControl}>
        {children}
      </ScrollView>
    </View>
  );
}

function Workspace({ styles, colors, session, demo, dark, onToggleTheme, ...profileProps }) {
  const [tab, setTab] = useState('overview');
  const [showProfile, setShowProfile] = useState(false);
  const [editor, setEditor] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const { width } = useWindowDimensions();
  const applications = useApplications(session, demo);
  const calendar = useInterviews(session, demo);
  const user = demo ? SAMPLE_USER : session.user;
  const isAdmin = user.role === 'admin';
  const tabs = isAdmin ? [...WORKSPACE_TABS, ADMIN_TAB] : WORKSPACE_TABS;
  const workspaceTab = tab === 'admin' && !isAdmin ? 'overview' : tab;
  const displayedTab = showProfile ? 'profile' : workspaceTab;

  useEffect(() => {
    const updateClock = () => setNow(new Date());
    const timer = setInterval(updateClock, 30_000);
    const listener = AppState.addEventListener('change', state => { if (state === 'active') updateClock(); });
    return () => { clearInterval(timer); listener.remove(); };
  }, []);

  useEffect(() => {
    if (!showProfile && !editor && workspaceTab !== 'admin') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showProfile) setShowProfile(false);
      else if (editor) setEditor(null);
      else setTab('overview');
      return true;
    });
    return () => listener.remove();
  }, [showProfile, editor, workspaceTab]);

  const openEditor = (id = '') => {
    setTab('applications');
    setEditor({ id });
  };

  function openTab(id) {
    setShowProfile(false);
    setEditor(null);
    setTab(id);
    if (['overview', 'alerts', 'calendar'].includes(id)) calendar.refresh();
    if (['overview', 'applications'].includes(id)) applications.refresh();
  }

  return (
    <>
      <SafeAreaView edges={['top']} style={styles.workspaceChrome}>
        <AppHeader styles={styles} dark={dark} onToggleTheme={onToggleTheme} workspace
          onAccount={() => setShowProfile(value => !value)} />
      </SafeAreaView>
      <WorkspacePanel styles={styles} active={displayedTab === 'overview'}>
        <OverviewScreen styles={styles} colors={colors} firstName={user.firstName} demo={demo}
          applications={applications} calendar={calendar} now={now} onOpenCalendar={() => openTab('calendar')}
          onOpenApplications={() => openTab('applications')} onOpenApplication={openEditor} onAdd={() => openEditor()} />
      </WorkspacePanel>
      <WorkspacePanel styles={styles} active={displayedTab === 'applications' && !editor}
        refreshControl={demo ? undefined : <RefreshControl refreshing={applications.loading}
          onRefresh={applications.refresh} tintColor={colors.accent} colors={[colors.accent]} />}>
        <ApplicationsScreen styles={styles} colors={colors} applications={applications}
          onOpen={openEditor} onAdd={() => openEditor()} />
      </WorkspacePanel>
      {tab === 'applications' && editor && <View style={displayedTab === 'applications' ? styles.workspacePanel : styles.hidden}>
        <ApplicationEditor key={editor.id} styles={styles} colors={colors} dark={dark} session={session} id={editor.id}
          preview={demo ? applications.items?.find(item => item._id === editor.id) : undefined}
          applications={applications} calendar={calendar} onClose={() => setEditor(null)}
          onOpenResumes={() => { setEditor(null); setTab('resumes'); }} />
      </View>}
      <WorkspacePanel styles={styles} active={displayedTab === 'calendar'} contentStyle={styles.calendarContent}
        refreshControl={demo ? undefined : (
          <RefreshControl refreshing={calendar.loading && calendar.interviews !== null}
            onRefresh={calendar.refresh} tintColor={colors.accent} colors={[colors.accent]} />
        )}>
        <CalendarScreen styles={styles} colors={colors} dark={dark} demo={demo} calendar={calendar} now={now} />
      </WorkspacePanel>
      <WorkspacePanel styles={styles} active={displayedTab === 'resumes'}>
        <ResumeSection active={displayedTab === 'resumes'} styles={styles} colors={colors}
          session={session} demo={demo} disabled={profileProps.busy} />
      </WorkspacePanel>
      <WorkspacePanel styles={styles} active={displayedTab === 'alerts'}>
        <AlertsScreen styles={styles} colors={colors} token={session?.token} active={displayedTab === 'alerts'}
          calendar={calendar} now={now} onOpenCalendar={() => openTab('calendar')} onOpenApplications={() => openTab('applications')} />
      </WorkspacePanel>
      <WorkspacePanel styles={styles} active={displayedTab === 'profile'}>
        <Profile {...profileProps} styles={styles} demo={demo} user={user} onClose={() => setShowProfile(false)} />
      </WorkspacePanel>
      {displayedTab === 'admin' && (
        <WorkspacePanel styles={styles} active>
          <AdminScreen styles={styles} colors={colors} session={session} />
        </WorkspacePanel>
      )}
      <SafeAreaView edges={['bottom']} style={styles.workspaceNav}>
        <View accessibilityRole="tablist" accessibilityLabel="Workspace navigation"
          style={[styles.workspaceTabs, width <= 360 && styles.compactWorkspaceTabs]}>
          {tabs.map(([id, label, icon]) => {
            const selected = displayedTab === id;
            return (
              <Pressable key={id} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected }}
                onPress={() => openTab(id)}
                style={({ pressed }) => [styles.workspaceTab, pressed && styles.workspaceTabPressed]}>
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
                  style={[styles.workspaceTabIconFrame, selected && styles.workspaceTabSelected]}>
                  <Feather name={icon} size={20} allowFontScaling={false}
                    style={[styles.workspaceTabIcon, selected && styles.workspaceHighlightText]} />
                </View>
                <Text numberOfLines={1} adjustsFontSizeToFit
                  style={[styles.workspaceTabLabel, width <= 360 && styles.compactWorkspaceTabLabel,
                    selected && styles.workspaceTabLabelSelected]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>
    </>
  );
}

function Nextstep() {
  const systemTheme = useColorScheme();
  const [theme, setTheme] = useState(null);
  const dark = (theme || systemTheme) === 'dark';
  const colors = palette[dark ? 'dark' : 'light'];
  const [fontsLoaded] = useFonts({
    DMSans_400Regular, DMSans_600SemiBold, DMSerifDisplay_400Regular, DMSerifDisplay_400Regular_Italic, ...Feather.font,
  });
  const styles = useMemo(() => makeStyles(colors, fontsLoaded), [colors, fontsLoaded]);
  const [mode, setMode] = useState('login');
  const [accountEmail, setAccountEmail] = useState('');
  const [session, setSession] = useState(null);
  const [demo, setDemo] = useState(false);
  const [restoring, setRestoring] = useState(hasApi);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!hasApi) return;
    let active = true;
    async function restore() {
      try {
        const stored = await SecureStore.getItemAsync(SESSION_KEY);
        if (!stored) return;
        const { userId, token } = JSON.parse(stored);
        if (typeof userId !== 'string' || typeof token !== 'string') return;
        const user = await getProfile(userId, token);
        if (active) setSession({ token, user });
      } catch (err) {
        if (err.status === 401 || err.status === 404) {
          await SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {});
          if (active) setNotice('Please sign in again to continue.');
        } else if (active) {
          setNotice('Could not restore your session. Sign in to reconnect.');
        }
      } finally {
        if (active) setRestoring(false);
      }
    }
    restore();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!session) return;
    let expired = false;
    return onSessionInvalidated(async token => {
      if (token !== session.token || expired) return;
      expired = true;
      await SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {});
      setSession(current => current?.token === token ? null : current);
      setMode('login');
      setNotice('Your session expired. Sign in again to continue.');
    });
  }, [session]);

  function changeMode(value, email = '', message = '') {
    setAccountEmail(email);
    setNotice(message);
    setMode(value);
  }

  async function startSession(nextSession) {
    let storageNotice = '';
    try {
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify({ userId: nextSession.user._id, token: nextSession.token }));
    } catch {
      storageNotice = 'Your sign-in could only be saved for this visit.';
    }
    setNotice(storageNotice);
    setSession(nextSession);
  }

  async function signOut() {
    if (demo) {
      setDemo(false);
      setMode('login');
      return;
    }
    setBusy(true);
    try {
      await SecureStore.deleteItemAsync(SESSION_KEY);
      setSession(null);
      setMode('login');
      setNotice('');
    } catch {
      setNotice('Could not clear the saved session. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function refresh() {
    setBusy(true);
    setNotice('');
    try {
      const user = await getProfile(session.user._id, session.token);
      setSession({ token: session.token, user });
    } catch (err) {
      if (err.status === 404) await signOut();
      else if (err.status !== 401) setNotice(err.message);
    } finally {
      setBusy(false);
    }
  }

  const inWorkspace = Boolean(session || demo);
  const toggleTheme = () => setTheme(dark ? 'light' : 'dark');
  return (
    <SafeAreaView edges={inWorkspace ? ['left', 'right'] : ['bottom', 'left', 'right']} style={styles.safe}>
      <StatusBar style={dark || inWorkspace ? 'light' : 'dark'} />
      {restoring ? (
        <View style={styles.loading}><ActivityIndicator color={colors.accent} /><Text style={styles.bodyText}>Opening Nextstep…</Text></View>
      ) : (
        <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {inWorkspace ? (
            <Workspace key={session?.user._id || 'demo'} styles={styles} colors={colors}
              session={session} demo={demo} dark={dark} onToggleTheme={toggleTheme}
              notice={notice} busy={busy} onRefresh={refresh} onSignOut={signOut} />
          ) : (
            <>
              <SafeAreaView edges={['top']}>
                <AppHeader styles={styles} dark={dark} onToggleTheme={toggleTheme} />
              </SafeAreaView>
              <ScrollView key={mode} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
                {mode === 'forgot' || mode === 'verify' ? (
                  <AccountEmailScreen mode={mode} changeMode={changeMode} colors={colors} styles={styles}
                    initialEmail={accountEmail} initialNotice={notice} />
                ) : (
                  <AuthScreen mode={mode} changeMode={changeMode} colors={colors} styles={styles}
                    onSession={startSession} onPreview={() => setDemo(true)} initialNotice={notice} />
                )}
              </ScrollView>
            </>
          )}
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return <SafeAreaProvider><Nextstep /></SafeAreaProvider>;
}
