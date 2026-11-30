import { useEffect, useRef, useState } from 'react';
import { createApplication, deleteApplication, listApplications, updateApplication } from './api.mjs';
import { exampleApplications } from './suggestionExamples';

export function useApplications(session, demo) {
  const userId = session?.user._id;
  const token = session?.token;
  const [items, setItems] = useState(demo ? exampleApplications : null);
  const [loading, setLoading] = useState(!demo);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const revision = useRef(0);
  const nextPreviewId = useRef(0);

  useEffect(() => {
    if (!userId || !token) return;
    let current = true;
    const startedAt = revision.current;
    setLoading(true);
    setError('');
    listApplications(userId, token).then(applications => {
      if (current && startedAt === revision.current) setItems(applications);
    }).catch(err => {
      if (current) setError(err.message);
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [userId, token, attempt]);

  async function save(input, id) {
    let item;
    if (demo) {
      const old = items?.find(application => application._id === id);
      item = { dateApplied: new Date().toISOString(), ...old, ...input, _id: id ?? `preview-${++nextPreviewId.current}` };
    } else {
      item = id ? await updateApplication(id, token, input) : await createApplication(userId, token, input);
    }
    revision.current += 1;
    setItems(current => [item, ...(current ?? []).filter(application => application._id !== item._id)]);
    return item;
  }

  async function remove(id) {
    if (!demo) await deleteApplication(id, token);
    revision.current += 1;
    setItems(current => current?.filter(application => application._id !== id) ?? []);
  }

  return { items, loading, error, refresh: () => setAttempt(value => value + 1), save, remove };
}
