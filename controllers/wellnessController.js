const mongoose = require('mongoose');
const JournalEntry = require('../models/JournalEntry');
const { ALLOWED_MOODS } = JournalEntry;
const { analyzeStressPatterns } = require('../services/aiService');
const { getHelplines } = require('../services/distressGuard');

/**
 * GET /api/wellness/trends?days=30
 * User-scoped MongoDB aggregation for dashboard charts and KPIs.
 */
async function getTrends(req, res, next) {
  try {
    const match = { user: new mongoose.Types.ObjectId(req.user.id) };

    if (req.query.days !== undefined && req.query.days !== '' && req.query.days !== 'all') {
      const days = Number(req.query.days);
      if (!Number.isInteger(days) || days < 1 || days > 365) {
        return res.status(400).json({
          message: 'Query parameter "days" must be an integer between 1 and 365.',
        });
      }
      const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      match.createdAt = { $gte: cutoff };
    }

    const [summaryAgg, dailyAgg, moodAgg, tagAgg] = await Promise.all([
      JournalEntry.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            totalEntries: { $sum: 1 },
            avgStress: { $avg: '$stressLevel' },
            totalStudyHours: { $sum: '$studyHours' },
            avgStudyHours: { $avg: '$studyHours' },
            distressCount: {
              $sum: { $cond: ['$distressFlag', 1, 0] },
            },
          },
        },
      ]),
      JournalEntry.aggregate([
        { $match: match },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
            },
            avgStress: { $avg: '$stressLevel' },
            totalStudyHours: { $sum: '$studyHours' },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        {
          $project: {
            _id: 0,
            date: '$_id',
            avgStress: { $round: ['$avgStress', 2] },
            totalStudyHours: { $round: ['$totalStudyHours', 1] },
            count: 1,
          },
        },
      ]),
      JournalEntry.aggregate([
        { $match: match },
        {
          $group: {
            _id: '$mood',
            count: { $sum: 1 },
          },
        },
      ]),
      JournalEntry.aggregate([
        { $match: match },
        { $unwind: '$tags' },
        {
          $group: {
            _id: '$tags',
            count: { $sum: 1 },
            avgStress: { $avg: '$stressLevel' },
          },
        },
        { $sort: { avgStress: -1, count: -1 } },
        { $limit: 6 },
        {
          $project: {
            _id: 0,
            tag: '$_id',
            count: 1,
            avgStress: { $round: ['$avgStress', 2] },
          },
        },
      ]),
    ]);

    const moodDistribution = {};
    for (const mood of ALLOWED_MOODS) {
      moodDistribution[mood] = 0;
    }
    for (const row of moodAgg) {
      if (row._id && Object.prototype.hasOwnProperty.call(moodDistribution, row._id)) {
        moodDistribution[row._id] = row.count;
      }
    }

    const summary = summaryAgg[0] || {
      totalEntries: 0,
      avgStress: 0,
      totalStudyHours: 0,
      avgStudyHours: 0,
      distressCount: 0,
    };

    return res.status(200).json({
      totalEntries: summary.totalEntries,
      avgStress: Number((summary.avgStress || 0).toFixed(2)),
      totalStudyHours: Number((summary.totalStudyHours || 0).toFixed(1)),
      avgStudyHours: Number((summary.avgStudyHours || 0).toFixed(1)),
      distressCount: summary.distressCount || 0,
      hasDistressEntries: (summary.distressCount || 0) > 0,
      dailySeries: dailyAgg,
      moodDistribution,
      peakStressTags: tagAgg,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/wellness/analyze
 * Analyzes user's last 10 entries via AI API or deterministic fallback.
 */
async function analyzeWellness(req, res, next) {
  try {
    const entries = await JournalEntry.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    const analysis = await analyzeStressPatterns(entries);
    const hasDistress = entries.some((entry) => Boolean(entry.distressFlag));

    const payload = {
      ...analysis,
      entriesAnalyzed: entries.length,
      showHelplines: hasDistress,
    };

    if (hasDistress) {
      const support = getHelplines();
      payload.helplines = support.helplines;
      payload.emergencyNote = support.emergencyNote;
    }

    return res.status(200).json(payload);
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/wellness/helplines
 * Static verified crisis and counseling resource list.
 */
function getHelplinesList(_req, res) {
  return res.status(200).json(getHelplines());
}

module.exports = {
  getTrends,
  analyzeWellness,
  getHelplinesList,
};
