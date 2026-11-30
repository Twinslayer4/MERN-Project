const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// A fake SDK isolates validation, key handling, and retries from network access.
function loadService(key, responses) {
  let constructions = 0;
  let calls = 0;
  const context = {
    exports: {},
    process: { env: { GEMINI_API_KEY: key } },
    setTimeout: callback => callback(),
    require(name) {
      assert.equal(name, '@google/genai');
      return { GoogleGenAI: class {
        constructor() {
          constructions++;
          this.models = { generateContent: async options => {
            assert.equal(options.config.responseMimeType, 'application/json');
            assert.match(options.contents, /resumeSuggestions/);
            const value = responses[calls++];
            if (value instanceof Error) throw value;
            return { text: typeof value === 'string' ? value : JSON.stringify(value) };
          } };
        }
      } };
    }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../services/geminiService.js'), 'utf8'), context);
  return { service: context.exports, counts: () => ({ constructions, calls }) };
}
const feedback = {
  summary: 'Relevant software experience.',
  matchedSkills: ['JavaScript'],
  missingSkills: ['Testing'],
  resumeSuggestions: ['Highlight relevant work.', 'Clarify contributions.', 'Describe existing tests.']
};

test('missing and blank keys are handled lazily', async () => {
  for (const key of [undefined, '', '   ']) {
    const { service, counts } = loadService(key, []);
    await assert.rejects(service.generateRecommendations('resume', 'job'), { status: 503 });
    assert.deepEqual(counts(), { constructions: 0, calls: 0 });
  }
});
test('valid feedback is returned without legacy projects', async () => {
  const { service, counts } = loadService('fake-key', [{ ...feedback, projects: ['obsolete'] }]);
  assert.deepEqual(counts(), { constructions: 0, calls: 0 });
  const result = await service.generateRecommendations('resume', 'job');
  assert.deepEqual(JSON.parse(JSON.stringify(result)), feedback);
  assert.deepEqual(counts(), { constructions: 1, calls: 1 });
});
test('empty skill arrays are allowed', async () => {
  const value = { ...feedback, matchedSkills: [], missingSkills: [] };
  const { service } = loadService('fake-key', [value]);
  assert.deepEqual(JSON.parse(JSON.stringify(await service.generateRecommendations('resume', 'job'))), value);
});
test('invalid JSON, old projects, blank skills and wrong suggestion counts are rejected', async () => {
  for (const value of ['not json', '', null, { ...feedback, resumeSuggestions: undefined, projects: [] }, { ...feedback, matchedSkills: [' '] }, { ...feedback, resumeSuggestions: ['Only one'] }, { ...feedback, resumeSuggestions: Array(7).fill('Too many') }]) {
    const { service } = loadService('fake-key', [value]);
    await assert.rejects(service.generateRecommendations('resume', 'job'), { status: 502 });
  }
});
test('transient errors retry, then return valid feedback', async () => {
  const { service, counts } = loadService('fake-key', [Object.assign(new Error('busy'), { status: 503 }), feedback]);
  assert.deepEqual(JSON.parse(JSON.stringify(await service.generateRecommendations('resume', 'job'))), feedback);
  assert.deepEqual(counts(), { constructions: 1, calls: 2 });
});

test('controller scopes saved feedback by user, resume and application and uses the saved description', async () => {
  const resumeId = 'a'.repeat(24), applicationId = 'b'.repeat(24), userId = 'c'.repeat(24);
  let filter, saved, read = false, destroyed = false;
  const context = { exports: {}, __dirname: '/app/controllers', process: { env: { GEMINI_API_KEY: 'fake-key' } }, console,
    require(name) {
      if (name === 'fs/promises') return { readFile: async () => { read = true; return Buffer.from('pdf'); } };
      if (name === 'path') return path;
      if (name === 'mongoose') return { isObjectIdOrHexString: v => typeof v === 'string' && /^[a-f0-9]{24}$/.test(v) };
      if (name === 'pdf-parse') return { PDFParse: class { async getText() { return { text: 'resume' }; } async destroy() { destroyed = true; } } };
      if (name === '../models') return {
        Resume: { findById: async () => ({ _id: resumeId, userID: userId, storedName: 'resume.pdf' }) },
        Application: { findOne: query => { assert.equal(query.userID, userId); assert.equal(query._id, applicationId); return { lean: async () => ({ jobDescription: 'saved description' }) }; } },
        Recommendation: { updateOne: async (q, update, options) => { filter = q; saved = update.$set.recommendations; assert.equal(options.upsert, true); } }
      };
      if (name === '../services/geminiService') return { generateRecommendations: async (resume, job) => { assert.equal(resume, 'resume'); assert.equal(job, 'saved description'); return feedback; } };
      throw Error(name);
    }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../controllers/recommendationsController.js'), 'utf8'), context);
  const res = { status(n) { this.code = n; return this; }, json(body) { this.body = body; return this; } };
  await context.exports.analyzeResume({ userId, body: { resumeId, applicationId, jobDescription: 'ignored' } }, res, err => { throw err; });
  assert.equal(res.code, 200);
  assert.deepEqual(JSON.parse(JSON.stringify(filter)), { userID: userId, resumeId, applicationId });
  assert.deepEqual(saved, feedback);
  assert.equal(read, true);
  assert.equal(destroyed, true);
});
