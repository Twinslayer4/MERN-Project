const { Application, Interview } = require('../models');

// Reads allowed types from the model, so they're defined in one place.
const TYPES = Interview.schema.path('type').enumValues;
const MAX_LEN = { company: 200, role: 200 };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

// The date pattern only checks the shape, so also confirm the day exists
// (for example, 2026-02-31 is rejected).
function isRealDate(value) {
  if (!DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

// Whitelist and validate the request body. Returns { fields } or { error }.
function pickFields(body = {}) {
  const fields = {};

  for (const key of ['company', 'role']) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== 'string') return { error: `${key} must be a string` };
    const value = body[key].trim();
    if (value === '') return { error: `${key} cannot be empty` };
    if (value.length > MAX_LEN[key]) {
      return { error: `${key} must be at most ${MAX_LEN[key]} characters` };
    }
    fields[key] = value;
  }

  if (body.type !== undefined) {
    if (!TYPES.includes(body.type)) {
      return { error: `type must be one of: ${TYPES.join(', ')}` };
    }
    fields.type = body.type;
  }

  if (body.date !== undefined) {
    if (typeof body.date !== 'string' || !isRealDate(body.date)) {
      return { error: 'date must be a valid date in YYYY-MM-DD format' };
    }
    fields.date = body.date;
  }

  if (body.time !== undefined) {
    if (typeof body.time !== 'string' || !TIME_PATTERN.test(body.time)) {
      return { error: 'time must be a valid 24-hour time in HH:MM format' };
    }
    fields.time = body.time;
  }

  if (body.notes !== undefined) {
    if (typeof body.notes !== 'string' || body.notes.trim().length > 2000) {
      return { error: 'notes must be a string of at most 2000 characters' };
    }
    fields.notes = body.notes.trim();
  }

  return { fields };
}

// Loads one interview + checks the caller owns it.
// If not, sends an error response + returns null.
async function loadInterview(req, res) {
  const interview = await Interview.findById(req.params.id);
  if (!interview) {
    res.status(404).json({ error: 'Interview not found' });
    return null;
  }
  if (String(interview.userID) !== req.userId) {
    res.status(403).json({ error: 'You can only access your own interviews' });
    return null;
  }
  return interview;
}

// GET /api/users/:userId/interviews   (soonest first)
exports.listInterviews = async (req, res, next) => {
  try {
    const interviews = await Interview.find({ userID: req.params.userId })
      .sort({ date: 1, time: 1 });
    res.status(200).json(interviews);
  } catch (err) {
    next(err);
  }
};

// POST /api/users/:userId/interviews
exports.createInterview = async (req, res, next) => {
  try {
    const { fields, error } = pickFields(req.body);
    if (error) return res.status(400).json({ error });

    for (const key of ['company', 'role', 'date', 'time']) {
      if (!fields[key]) return res.status(400).json({ error: `${key} is required` });
    }

    const { applicationId } = req.body;
    if (applicationId !== undefined) {
      if (typeof applicationId !== 'string' || !/^[a-f\d]{24}$/i.test(applicationId)) {
        return res.status(400).json({ error: 'applicationId must be a valid application ID' });
      }
      if (!await Application.exists({ _id: applicationId, userID: req.userId })) {
        return res.status(404).json({ error: 'Application not found' });
      }
      fields.applicationId = applicationId;
    }

    const interview = await Interview.create({ ...fields, userID: req.userId });
    res.status(201).location(`/api/interviews/${interview._id}`).json(interview);
  } catch (err) {
    next(err);
  }
};

// GET /api/interviews/:id
exports.getInterview = async (req, res, next) => {
  try {
    const interview = await loadInterview(req, res);
    if (!interview) return;
    res.status(200).json(interview);
  } catch (err) {
    next(err);
  }
};

// PATCH /api/interviews/:id
exports.updateInterview = async (req, res, next) => {
  try {
    const interview = await loadInterview(req, res);
    if (!interview) return;

    const { fields, error } = pickFields(req.body);
    if (error) return res.status(400).json({ error });
    if (Object.keys(fields).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    interview.set(fields);
    await interview.save();
    res.status(200).json(interview);
  } catch (err) {
    next(err);
  }
};

// DELETE /api/interviews/:id
exports.deleteInterview = async (req, res, next) => {
  try {
    const interview = await loadInterview(req, res);
    if (!interview) return;

    await interview.deleteOne();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
};
