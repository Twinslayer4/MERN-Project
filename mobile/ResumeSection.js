import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ApiError, deleteResume, downloadResume, listResumes, uploadResume } from './api.mjs';
import { WorkspaceHeading } from './WorkspaceHeading';

const PDF_TYPE = 'application/pdf';
const MAX_SIZE = 5 * 1024 * 1024;

function formatDetails({ size, uploadedAt }) {
  const sizeLabel = size >= 1024 * 1024
    ? `${(size / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(size / 1024))} KB`;
  const date = new Date(uploadedAt).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric',
  });
  return `${sizeLabel} · ${date}`;
}

export function ResumeSection({ active, styles, colors, session, demo, disabled }) {
  const userId = session?.user._id;
  const token = session?.token;
  const [resumes, setResumes] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [action, setAction] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const revision = useRef(0);
  const unavailable = disabled || demo || resumes === null || !!action;
  const uploadDisabled = unavailable || resumes?.length >= 5;

  useEffect(() => {
    if (!active || !userId || !token) return;
    let current = true;
    const startedAt = revision.current;
    setLoadError('');
    listResumes(userId, token).then(files => {
      if (current && startedAt === revision.current) setResumes(files);
    }).catch(err => {
      if (current && startedAt === revision.current) setLoadError(err.message);
    });
    return () => { current = false; };
  }, [userId, token, attempt, active]);

  async function chooseResume() {
    if (uploadDisabled) return;
    setAction('choosing');
    setMessage('');
    setError('');
    // Android grants access to the selected content URI. Expo Go's picker cache can be outside the app's scoped files.
    const copyToCacheDirectory = Platform.OS !== 'android';
    let file;
    try {
      const picked = await DocumentPicker.getDocumentAsync({ type: PDF_TYPE, copyToCacheDirectory });
      if (picked.canceled) return;
      const asset = picked.assets[0];
      file = new File(asset.uri);
      if (!/\.pdf$/i.test(asset.name)) {
        setError('Choose a file with a .pdf extension.');
        return;
      }
      if ((asset.size ?? file.size) > MAX_SIZE) {
        setError('Choose a PDF that is 5 MB or smaller.');
        return;
      }
      if (!file.exists || file.size === 0) {
        setError('This PDF is empty or could not be read. Choose another file.');
        return;
      }

      setAction('uploading');
      const resume = await uploadResume(userId, token, asset.name, file);
      revision.current += 1;
      setLoadError('');
      setResumes(current => current.some(item => item._id === resume._id) ? current : [resume, ...current]);
      setMessage('Resume saved to your account.');
    } catch (err) {
      if (err.status === 401) {
        setError('Your session expired. Sign in again to upload a resume.');
      } else {
        setError(err instanceof ApiError ? err.message : 'Could not open the selected file. Please try again.');
      }
    } finally {
      try {
        if (copyToCacheDirectory && file?.exists) file.delete();
      } catch {
        // The picker uses the app cache, which the OS can clear.
      }
      setAction(null);
    }
  }

  async function removeResume(resume) {
    setAction(resume._id);
    setError('');
    setMessage('');
    try {
      await deleteResume(resume._id, token);
      revision.current += 1;
      setLoadError('');
      setResumes(current => current.filter(item => item._id !== resume._id));
      setMessage('Resume removed.');
    } catch (err) {
      setError(err.message);
    } finally {
      setAction(null);
    }
  }

  async function shareResume(resume) {
    if (unavailable) return;
    setAction(`download-${resume._id}`);
    setMessage('');
    setError('');
    let file;
    try {
      if (!await Sharing.isAvailableAsync()) throw new Error('Sharing is unavailable on this device.');
      const bytes = await downloadResume(resume._id, token);
      const folder = new Directory(Paths.cache, 'nextstep-resumes', encodeURIComponent(resume._id));
      folder.create({ intermediates: true, idempotent: true });
      const name = resume.originalName.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/\.pdf$/i, '');
      file = new File(folder, `${name || 'resume'}.pdf`);
      file.create({ overwrite: true });
      file.write(bytes);
      await Sharing.shareAsync(file.uri, { mimeType: PDF_TYPE, UTI: 'com.adobe.pdf' });
    } catch (err) {
      setError(err.message);
    } finally {
      try { if (file?.exists) file.delete(); } catch { /* The OS can clear the cache. */ }
      setAction(null);
    }
  }

  function confirmRemove(resume) {
    Alert.alert('Remove resume?', `${resume.originalName} will be removed from your account.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeResume(resume) },
    ]);
  }

  const uploadLabel = action === 'uploading' ? 'Uploading…' : action === 'choosing' ? 'Choosing file…'
    : resumes?.length ? 'Upload a PDF' : 'Upload your first resume';
  const uploadButton = (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: uploadDisabled, busy: action === 'uploading' }}
      disabled={uploadDisabled} onPress={chooseResume}
      style={({ pressed }) => [styles.button, (pressed || uploadDisabled) && styles.busy]}>
      <Text style={styles.buttonLabel}>{uploadLabel}</Text>
    </Pressable>
  );

  return (
    <View style={styles.workspacePage}>
      <WorkspaceHeading styles={styles} title="Resumes" description="Store up to five PDFs, 5 MB each." />
      {resumes !== null && (
        <View style={styles.resumeSummary}>
          <Text style={styles.bodyText}>Total resumes</Text>
          <Text style={styles.resumeCount}>{resumes.length}</Text>
        </View>
      )}
      <Text accessibilityRole="header" style={styles.sectionTitle}>Resume library</Text>
      {loadError ? (
        <View style={[styles.card, styles.resumeState]}>
          <Text accessibilityRole="alert" style={styles.error}>{loadError}</Text>
          <Pressable accessibilityRole="button" disabled={disabled} style={styles.resumeAction}
            onPress={() => { setLoadError(''); setAttempt(current => current + 1); }}>
            <Text style={styles.link}>Retry loading</Text>
          </Pressable>
        </View>
      ) : resumes === null && !demo ? (
        <View accessibilityLiveRegion="polite" style={[styles.card, styles.resumeLoading]}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={styles.bodyText}>Loading resumes…</Text>
        </View>
      ) : resumes?.length ? (
        <View style={styles.resumeLibrary}>
          {uploadButton}
          {resumes.map(resume => (
            <View key={resume._id} style={[styles.card, styles.resumeRow]}>
              <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
                style={styles.resumeType}><Text style={styles.resumeTypeLabel}>PDF</Text></View>
              <View style={styles.column}>
                <Text style={styles.resumeName}>{resume.originalName}</Text>
                <Text style={styles.bodyText}>{formatDetails(resume)}</Text>
                <View style={styles.row}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Download ${resume.originalName}`}
                    accessibilityState={{ disabled: unavailable }} disabled={unavailable}
                    onPress={() => shareResume(resume)} style={styles.resumeAction}>
                    <Text style={[styles.link, unavailable && styles.busy]}>
                      {action === `download-${resume._id}` ? 'Downloading…' : 'Download'}
                    </Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${resume.originalName}`}
                    accessibilityState={{ disabled: unavailable }} disabled={unavailable}
                    onPress={() => confirmRemove(resume)} style={styles.resumeAction}>
                    <Text style={[styles.link, styles.error, unavailable && styles.busy]}>
                      {action === resume._id ? 'Removing…' : 'Remove'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <View style={[styles.card, styles.resumeEmpty]}>
          <Text style={styles.resumeName}>{demo ? 'Your resume library' : 'No resumes uploaded yet'}</Text>
          {demo ? (
            <Text style={[styles.bodyText, styles.resumeEmptyText]}>
              Sign in with a connected Nextstep account to upload and manage resumes.
            </Text>
          ) : uploadButton}
        </View>
      )}
      {!!message && <Text accessibilityLiveRegion="polite" style={styles.link}>{message}</Text>}
      {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
    </View>
  );
}
