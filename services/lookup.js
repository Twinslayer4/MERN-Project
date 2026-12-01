const cheerio = require('cheerio');
const normalizeJobDescription = require('./jobDescription');
const dns = require('dns').promises;
const net = require('net');

const UA = 'JobTrackerStudentProject/1.0';
const unavailablePosting = 'This posting is unavailable. Check the link or enter the job details manually.';

function isPrivate(ip) {
  if (net.isIPv6(ip)) {
    return ip === '::1' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80');
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254);
}

async function assertPublicUrl(raw) {
  const url = new URL(raw);
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Only http and https links are allowed');
  }
  const addrs = await dns.lookup(url.hostname, { all: true });
  if (addrs.some((a) => isPrivate(a.address))) {
    throw new Error('That address is not allowed');
  }
  return url;
}

async function safeFetch(raw) {
  let url = await assertPublicUrl(raw);
  for (let i = 0; i < 4; i++) {
    const res = await fetch(url, {
      redirect: 'manual',
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(8000)
    });
    const next = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && next) {
      url = await assertPublicUrl(new URL(next, url).href);
      continue;
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error('This site restricts automatic imports. Open the posting and enter its details manually.');
    }
    if (res.status === 404 || res.status === 410) {
      throw new Error(unavailablePosting);
    }
    if (!res.ok) throw new Error(`Site returned ${res.status}`);
    return { url, body: await res.text() };
  }
  throw new Error('Too many redirects');
}

async function workableJob(url) {
  if (url.hostname !== 'apply.workable.com') return null;
  const match = url.pathname.match(/^\/([a-z\d_-]+)\/j\/([a-z\d]+)(?:\/apply)?\/?$/i);
  if (!match) return null;
  const [, account, shortcode] = match;

  try {
    const { body } = await safeFetch(`https://www.workable.com/api/accounts/${encodeURIComponent(account)}?details=true`);
    const board = JSON.parse(body);
    if (!Array.isArray(board?.jobs)) return null;
    const job = board.jobs.find(item => typeof item?.shortcode === 'string'
      && item.shortcode.toUpperCase() === shortcode.toUpperCase());
    if (!job) return null;

    return {
      jobTitle: job.title || '',
      company: board.name || account,
      location: [job.city, job.state, job.country].filter(Boolean).join(', ') || (job.telecommuting ? 'Remote' : ''),
      description: normalizeJobDescription(job.description).slice(0, 5000),
    };
  } catch {
    return null;
  }
}

async function importJob(rawUrl) {
  const url = new URL(rawUrl);
  if (['jobs.lever.co', 'jobs.eu.lever.co'].includes(url.hostname)) {
    url.pathname = url.pathname.replace(/^(\/[^/]+\/[a-f\d-]{36})\/apply\/?$/i, '$1');
  }

  const greenhouse = await require('./greenhouse')(url);
  if (greenhouse) return greenhouse;

  const { url: resolvedUrl, body } = await safeFetch(url);
  if (resolvedUrl.hostname === 'apply.workable.com' && /^\/(?:[a-z\d_-]+\/?)?$/i.test(resolvedUrl.pathname)) {
    const requestedWorkableJob = url.hostname === 'apply.workable.com'
      && /^(?:\/[a-z\d_-]+)?\/j\/[a-z\d]+(?:\/apply)?\/?$/i.test(url.pathname);
    throw new Error(requestedWorkableJob ? unavailablePosting : 'Open an individual job posting and paste that link.');
  }
  const workable = await workableJob(resolvedUrl);
  if (workable) return workable;

  const $ = cheerio.load(body);
  let job = null;
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const data = JSON.parse($(el).contents().text());
      const items = Array.isArray(data) ? data : data['@graph'] || [data];
      const found = items.find(item => [item?.['@type']].flat().includes('JobPosting'));
      if (found) job = found;
    } catch (e) {
      return;
    }
  });
  if (job) {
    const places = Array.isArray(job.jobLocation) ? job.jobLocation : [job.jobLocation];
    const locations = places.map(place => {
      const address = place?.address;
      if (typeof address === 'string') return address.trim();
      return [address?.addressLocality, address?.addressRegion]
        .filter(value => typeof value === 'string' && value.trim()).map(value => value.trim()).join(', ');
    }).filter(Boolean);
    return {
      jobTitle: job.title || '',
      company: (job.hiringOrganization && job.hiringOrganization.name) || '',
      location: [...new Set(locations)].join(' / ').slice(0, 500) || (job.jobLocationType === 'TELECOMMUTE' ? 'Remote' : ''),
      description: normalizeJobDescription(job.description).slice(0, 5000)
    };
  }
  return {
    jobTitle: $('meta[property="og:title"]').attr('content') || $('title').text().trim(),
    company: $('meta[property="og:site_name"]').attr('content') || '',
    description: normalizeJobDescription($('meta[property="og:description"]').attr('content')).slice(0, 5000)
  };
}

async function companyInfo(name) {
  const title = encodeURIComponent(name.trim().replace(/\s+/g, '_'));
  const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${title}`, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(8000)
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (data.type === 'disambiguation') return null;
  return {
    name: data.title,
    description: data.extract,
    source: data.content_urls && data.content_urls.desktop && data.content_urls.desktop.page
  };
}

module.exports = { importJob, companyInfo };
