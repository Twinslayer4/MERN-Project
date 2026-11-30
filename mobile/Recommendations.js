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
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(false);

  useEffect(() => {
    let current = true;
    listResumes(userId, token).then(items => { if (current) setResumes(items); })
      .catch(err => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [userId, token, attempt]);

  useEffect(() => {
    if (!resumeId) return;
    let current = true;
    setLoading(true);
    getRecommendations(token, resumeId, applicationId).then(data => { if (current) setResult(data); })
      .catch(err => { if (current) setError(err.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [token, applicationId, resumeId]);

  async function generate() {
    if (pending.current || !resumeId || !descriptionSaved) return;
    pending.current = true;
    setGenerating(true);
    setError('');
    try { setResult(await generateRecommendations(token, resumeId, applicationId)); }
    catch (err) { setError(err.message); }
    finally { pending.current = false; setGenerating(false); }
  }

  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.sectionTitle}>Resume recommendations</Text>
    <Text style={styles.bodyText}>Compare a saved resume with this application’s job description.</Text>
    {!descriptionSaved && <Text style={styles.bodyText}>Save a job description to generate recommendations.</Text>}
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {resumes === null && !error && <ActivityIndicator accessibilityLabel="Loading resumes" color={colors.accent} />}
    {resumes === null && !!error && <Button styles={styles} secondary title="Retry loading resumes" onPress={() => {
      setError(''); setAttempt(value => value + 1);
    }} />}
    {resumes?.length === 0 && <Button styles={styles} secondary title="Open Resumes" onPress={onOpenResumes} />}
    {resumes?.length > 0 && <>
      <Choices styles={styles} label="Select a resume" options={resumes.map(resume => [resume._id, resume.originalName])}
        value={resumeId} onChange={value => { if (value !== resumeId) { setResult(null); setError(''); setResumeId(value); } }} disabled={generating} />
      <Button styles={styles} secondary title={generating ? 'Generating recommendations…' : 'Generate recommendations'}
        disabled={!resumeId || !descriptionSaved || loading || generating} onPress={generate} />
    </>}
    {loading && <ActivityIndicator accessibilityLabel="Loading recommendations" color={colors.accent} />}
    {result && <>
      <Text style={styles.bodyText}>{result.summary}</Text>
      {result.matchedSkills?.length > 0 && <Text style={styles.bodyText}>Matched skills · {result.matchedSkills.join(', ')}</Text>}
      {result.missingSkills?.length > 0 && <Text style={styles.bodyText}>Skills to develop · {result.missingSkills.join(', ')}</Text>}
      {result.projects?.map((project, i) => <View key={`${i}-${project.title}`} style={styles.detail}>
        <Text style={styles.overviewCompany}>{project.title}</Text>
        <Text style={styles.bodyText}>{project.description}</Text>
        {!!project.difficulty && <Text style={styles.bodyText}>{project.difficulty}</Text>}
        {project.features?.map((feature, index) => <Text key={index} style={styles.bodyText}>• {feature}</Text>)}
      </View>)}
    </>}
  </View>;
}
