import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { generateRecommendations, getRecommendations, listResumes } from './api.mjs';
import { Button, Choices } from './FormControls';

export function Recommendations({ styles, colors, userId, token, applicationId, descriptionSaved, onOpenResumes }) {
  const [resumes, setResumes] = useState(null);
  const [resumeId, setResumeId] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [resumeError, setResumeError] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(false);

  useEffect(() => {
    let current = true;
    listResumes(userId, token).then(items => { if (current) setResumes(items); })
      .catch(err => { if (current) setResumeError(err.message); });
    return () => { current = false; };
  }, [userId, token, attempt]);

  useEffect(() => {
    if (!resumeId) return;
    let current = true;
    getRecommendations(token, resumeId, applicationId).then(data => { if (current) setResult(data); })
      .catch(err => { if (current) setError(err.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [token, applicationId, resumeId]);

  async function generate() {
    if (pending.current || loading || !resumeId || !descriptionSaved) return;
    pending.current = true;
    setGenerating(true);
    setError('');
    try { setResult(await generateRecommendations(token, resumeId, applicationId)); }
    catch (err) { setError(err.message); }
    finally { pending.current = false; setGenerating(false); }
  }

  const suggestions = result?.resumeSuggestions ?? [];
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.sectionTitle}>Tailored resume feedback</Text>
    <Text style={styles.bodyText}>Compare a saved resume with this application’s job description.</Text>
    {!descriptionSaved && <Text style={styles.bodyText}>Save a job description to generate feedback.</Text>}
    {!!resumeError && <Text accessibilityRole="alert" style={styles.error}>{resumeError}</Text>}
    {resumes === null && !resumeError && <ActivityIndicator accessibilityLabel="Loading resumes" color={colors.accent} />}
    {resumes === null && !!resumeError && <Button styles={styles} secondary title="Retry loading resumes" onPress={() => {
      setResumeError(''); setAttempt(value => value + 1);
    }} />}
    {resumes?.length === 0 && <>
      <Text style={styles.bodyText}>Upload a PDF resume to request feedback.</Text>
      <Button styles={styles} secondary title="Open Resumes" onPress={onOpenResumes} />
    </>}
    {resumes?.length > 0 && <>
      <Text style={styles.label}>Select a resume</Text>
      <Choices styles={styles} label="Select a resume" options={resumes.map(resume => [resume._id, resume.originalName])}
        value={resumeId} onChange={value => {
          if (value === resumeId || pending.current) return;
          setResult(null);
          setError('');
          setLoading(true);
          setResumeId(value);
        }} disabled={generating} />
      <Text style={styles.bodyText}>Generating feedback sends the extracted resume text and saved job description to Google Gemini. Review its suggestions before using them.</Text>
      <Button styles={styles} secondary title={generating ? 'Generating feedback…' : result ? 'Regenerate feedback' : 'Generate feedback'}
        disabled={!resumeId || !descriptionSaved || loading || generating} onPress={generate} />
    </>}
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {loading && <ActivityIndicator accessibilityLabel="Loading saved feedback" color={colors.accent} />}
    {generating && <Text accessibilityLiveRegion="polite" style={styles.bodyText}>Analyzing your resume against the saved job description.</Text>}
    {!!resumeId && !loading && !generating && !result && !error && <Text style={styles.bodyText}>
      There’s no saved feedback for this resume and application yet.
    </Text>}
    {result && <>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Saved feedback</Text>
      <Text style={styles.bodyText}>Regenerate feedback after changing the job description.</Text>
      <View style={styles.detail}>
        <Text style={styles.overviewCompany}>Resume summary</Text>
        <Text style={styles.bodyText}>{result.summary}</Text>
      </View>
      <View style={styles.detail}>
        <Text style={styles.overviewCompany}>Matched skills</Text>
        <Text style={styles.bodyText}>{result.matchedSkills?.join(', ') || 'No matching skills were identified.'}</Text>
      </View>
      <View style={styles.detail}>
        <Text style={styles.overviewCompany}>Skills not evidenced</Text>
        <Text style={styles.bodyText}>{result.missingSkills?.join(', ') || 'No additional skill gaps were identified.'}</Text>
      </View>
      <View style={styles.detail}>
        <Text style={styles.overviewCompany}>Resume improvement suggestions</Text>
        {suggestions.length ? suggestions.map((suggestion, index) => (
          <Text key={index} style={styles.bodyText}>{index + 1}. {suggestion}</Text>
        )) : <Text style={styles.bodyText}>This analysis predates tailored resume suggestions. Regenerate feedback for an updated analysis.</Text>}
      </View>
    </>}
  </View>;
}
