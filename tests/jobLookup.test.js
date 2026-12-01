const assert = require('node:assert/strict');
const { test } = require('node:test');
const { promises: dns } = require('node:dns');
const { importJob } = require('../services/lookup');

function mockPages(t, pages) {
  t.mock.method(dns, 'lookup', async () => [{ address: '203.0.113.10', family: 4 }]);
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input).href;
    assert.ok(Object.hasOwn(pages, url), `Unexpected import request: ${url}`);
    return pages[url]();
  });
}

test('imports the posting represented by a Greenhouse embedded application link', async t => {
  mockPages(t, {
    'https://boards-api.greenhouse.io/v1/boards/example/jobs/42': () => Response.json({
      title: 'Engineer', company_name: 'Example Co', location: { name: 'Orlando' },
      content: '<p>Build and maintain software.</p>',
    }),
  });
  const result = await importJob('https://boards.greenhouse.io/embed/job_app?for=example&token=42');
  assert.deepEqual(result, {
    jobTitle: 'Engineer', company: 'Example Co', location: 'Orlando',
    description: 'Build and maintain software.',
  });
});

test('opens the full Lever posting for an application link', async t => {
  const posting = 'https://jobs.eu.lever.co/example/01234567-89ab-cdef-0123-456789abcdef';
  mockPages(t, {
    [posting]: () => new Response(`<script type="application/ld+json">${JSON.stringify({
      '@graph': [null, {
        '@type': ['Thing', 'JobPosting'], title: 'Engineer',
        hiringOrganization: { name: 'Example Co' },
        jobLocation: { address: { addressLocality: 'Paris' } },
        description: '<p>Build and maintain software.</p>',
      }],
    })}</script>`),
  });
  const result = await importJob(posting + '/apply');
  assert.deepEqual(result, {
    jobTitle: 'Engineer', company: 'Example Co', location: 'Paris',
    description: 'Build and maintain software.',
  });
});

test('resolves a Workable application short link and matches the specific job in the public feed', async t => {
  const shortUrl = 'https://apply.workable.com/j/ABC123/apply';
  const resolvedUrl = 'https://apply.workable.com/example/j/ABC123/apply/';
  const publicFeed = 'https://www.workable.com/api/accounts/example?details=true';
  const resolvedFeed = 'https://apply.workable.com/api/v1/widget/accounts/example?details=true';
  mockPages(t, {
    [shortUrl]: () => Response.redirect(resolvedUrl, 302),
    [resolvedUrl]: () => new Response('<title>Application form</title>'),
    [publicFeed]: () => Response.redirect(resolvedFeed, 301),
    [resolvedFeed]: () => Response.json({
      name: 'Example Co',
      jobs: [
        { shortcode: 'OTHER123', title: 'A different role' },
        { shortcode: 'ABC123', title: 'Engineer', city: 'London', state: 'England',
          country: 'United Kingdom', description: '<p>Build and maintain software.</p>' },
      ],
    }),
  });
  const result = await importJob(shortUrl);
  assert.deepEqual(result, {
    jobTitle: 'Engineer', company: 'Example Co', location: 'London, England, United Kingdom',
    description: 'Build and maintain software.',
  });
});

test('rejects an expired Workable posting that redirects to the company board', async t => {
  const expired = 'https://apply.workable.com/example/j/ABC123/apply/';
  const board = 'https://apply.workable.com/example/';
  mockPages(t, {
    [expired]: () => Response.redirect(board, 302),
    [board]: () => new Response('<title>Example Co - Current Openings</title>'),
  });
  await assert.rejects(importJob(expired), /posting is unavailable.*enter the job details manually/);
});

test('asks for an individual posting when given a Workable company board', async t => {
  const board = 'https://apply.workable.com/example/';
  mockPages(t, { [board]: () => new Response('<title>Example Co - Current Openings</title>') });
  await assert.rejects(importJob(board), /individual job posting/);
});

test('asks for an individual posting when given a Greenhouse job listing page', async t => {
  mockPages(t, {});
  await assert.rejects(importJob('https://job-boards.greenhouse.io/example'), /individual job posting/);
});

test('offers manual entry when a site rejects automatic access', async t => {
  const url = 'https://jobsite.example.test/posting/42';
  mockPages(t, { [url]: () => new Response('', { status: 401 }) });
  await assert.rejects(importJob(url), /enter its details manually/);
});
