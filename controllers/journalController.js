const mongoose = require('mongoose');
const JournalEntry = require('../models/JournalEntry');
const { ALLOWED_MOODS } = JournalEntry;
const { scanForDistress, getHelplines } = require('../services/distressGuard');

function normalizeTags(rawTags) {
  let list = [];
  if (Array.isArray(rawTags)) {
    list = rawTags;
  } else if (typeof rawTags === 'string') {
    list = rawTags.split(',');
  } else {
    return [];
  }

  const unique = new Set();
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const cleaned = item.replace(/^#+/, '').trim().toLowerCase().slice(0, 30);
    if (cleaned) unique.add(cleaned);
    if (unique.size >= 10) break;
  }
  return Array.from(unique);
}

/**
 * POST /api/journal
 */
async function createEntry(req, res, next) {
  try {
    const { mood, stressLevel, studyHours, tags, content } = req.body || {};

    if (typeof mood !== 'string' || !ALLOWED_MOODS.includes(mood)) {
      return res.status(400).json({
        message: `Mood must be one of: ${ALLOWED_MOODS.join(', ')}.`,
      });
    }

    const parsedStress = Number(stressLevel);
    if (!Number.isInteger(parsedStress) || parsedStress < 1 || parsedStress > 5) {
      return res.status(400).json({
        message: 'Stress level must be a whole number between 1 and 5.',
      });
    }

    const parsedStudyHours = studyHours === undefined || studyHours === '' ? 0 : Number(studyHours);
    if (!Number.isFinite(parsedStudyHours) || parsedStudyHours < 0 || parsedStudyHours > 24) {
      return res.status(400).json({
        message: 'Study hours must be a number between 0 and 24.',
      });
    }

    if (typeof content !== 'string' || content.trim().length === 0) {
      return res.status(400).json({
        message: 'Please write a short reflection for your check-in.',
      });
    }

    if (content.trim().length > 2000) {
      return res.status(400).json({
        message: 'Journal reflection cannot exceed 2000 characters.',
      });
    }

    const cleanTags = normalizeTags(tags);
    const trimmedContent = content.trim();

    // Deterministic server-side crisis/distress check
    const guardResult = scanForDistress(trimmedContent);

    // Strictly bind ownership to req.user.id derived from verified JWT
    const entry = await JournalEntry.create({
      user: req.user.id,
      mood,
      stressLevel: parsedStress,
      studyHours: Math.round(parsedStudyHours * 10) / 10,
      tags: cleanTags,
      content: trimmedContent,
      distressFlag: guardResult.distressFlag,
      distressCategories: guardResult.categories,
    });

    const payload = {
      message: 'Check-in saved securely.',
      entry: entry.toJSON(),
      showHelplines: guardResult.distressFlag,
    };

    if (guardResult.distressFlag) {
      const support = getHelplines();
      payload.helplines = support.helplines;
      payload.emergencyNote = support.emergencyNote;
      payload.supportMessage =
        'We noticed you may be going through a really hard moment. You do not have to carry this alone—please consider reaching out to someone you trust or one of the free, confidential helplines below.';
    }

    return res.status(201).json(payload);
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/journal?days=7&mood=Stressed
 */
async function getEntries(req, res, next) {
  try {
    const query = { user: req.user.id };

    if (req.query.days !== undefined && req.query.days !== '' && req.query.days !== 'all') {
      const days = Number(req.query.days);
      if (!Number.isInteger(days) || days < 1 || days > 365) {
        return res.status(400).json({
          message: 'Query parameter "days" must be an integer between 1 and 365.',
        });
      }
      const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      query.createdAt = { $gte: cutoff };
    }

    if (req.query.mood !== undefined && req.query.mood !== '' && req.query.mood !== 'all') {
      const moodFilter = String(req.query.mood);
      if (!ALLOWED_MOODS.includes(moodFilter)) {
        return res.status(400).json({
          message: `Query parameter "mood" must be one of: ${ALLOWED_MOODS.join(', ')}.`,
        });
      }
      query.mood = moodFilter;
    }

    const entries = await JournalEntry.find(query)
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    const hasDistressEntries = await JournalEntry.exists({
      user: req.user.id,
      distressFlag: true,
    });

    return res.status(200).json({
      count: entries.length,
      entries,
      hasDistressEntries: Boolean(hasDistressEntries),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/journal/:id
 */
async function deleteEntry(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: 'Invalid journal entry ID.',
      });
    }

    // Strict ownership filter prevents cross-user deletion (IDOR protection)
    const deleted = await JournalEntry.findOneAndDelete({
      _id: id,
      user: req.user.id,
    });

    if (!deleted) {
      return res.status(404).json({
        message: 'Journal entry not found.',
      });
    }

    return res.status(200).json({
      message: 'Journal entry deleted.',
      id: String(deleted._id),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createEntry,
  getEntries,
  deleteEntry,
};
