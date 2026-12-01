const normalizeJobDescription = require('./jobDescription');

const UA = 'JobTrackerStudentProject/1.0';

module.exports = async function greenhouseJob(rawUrl) {
  const url = new URL(rawUrl);
  if (!/(^|\.)greenhouse\.io$/.test(url.hostname)) return null;
  const match = url.pathname.match(/^\/([^/]+)\/jobs\/(\d+)(?=\/|$)/);
  const embeddedJob = /^\/embed\/job_app\/?$/.test(url.pathname);
  const board = match?.[1] ?? (embeddedJob ? url.searchParams.get('for') : null);
  const id = match?.[2] ?? (embeddedJob ? url.searchParams.get('token') : null);

  if (!board || !/^\d+$/.test(id)) {
    const boardHost = ['boards.greenhouse.io', 'job-boards.greenhouse.io'].includes(url.hostname);
    const boardPage = /^\/[^/]+\/?$|^\/embed\/job_board\/?$/.test(url.pathname);
    if (boardHost && boardPage && !url.searchParams.has('gh_jid')) {
      throw new Error('Open an individual job posting and paste that link.');
    }
    return null;
  }
  const api = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs/${id}`;
  const res = await fetch(api, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(8000)
  });
  if (!res.ok) return null;
  const data = await res.json();
  return {
    jobTitle: data.title || '',
    company: data.company_name || board,
    location: (data.location && data.location.name) || '',
    description: normalizeJobDescription(data.content).slice(0, 5000)
  };
};