const mongoose = require('mongoose');

const ALLOWED_MOODS = [
  'Great',
  'Okay',
  'Stressed',
  'Overwhelmed',
  'Exhausted',
  'Low',
];

const journalEntrySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    mood: {
      type: String,
      required: [true, 'Mood selection is required.'],
      enum: {
        values: ALLOWED_MOODS,
        message: 'Mood must be one of: Great, Okay, Stressed, Overwhelmed, Exhausted, Low.',
      },
    },
    stressLevel: {
      type: Number,
      required: [true, 'Stress level is required.'],
      min: [1, 'Stress level must be between 1 and 5.'],
      max: [5, 'Stress level must be between 1 and 5.'],
      validate: {
        validator: Number.isInteger,
        message: 'Stress level must be a whole number between 1 and 5.',
      },
    },
    studyHours: {
      type: Number,
      required: [true, 'Study hours is required.'],
      min: [0, 'Study hours cannot be negative.'],
      max: [24, 'Study hours cannot exceed 24 in a single day.'],
      default: 0,
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator(arr) {
          return Array.isArray(arr) && arr.length <= 10;
        },
        message: 'You can add up to 10 tags per entry.',
      },
    },
    content: {
      type: String,
      required: [true, 'Journal reflection cannot be empty.'],
      trim: true,
      minlength: [1, 'Journal reflection cannot be empty.'],
      maxlength: [2000, 'Journal reflection cannot exceed 2000 characters.'],
    },
    distressFlag: {
      type: Boolean,
      default: false,
    },
    distressCategories: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Compound index for efficient user-scoped chronological queries
journalEntrySchema.index({ user: 1, createdAt: -1 });

const JournalEntry = mongoose.model('JournalEntry', journalEntrySchema);

module.exports = JournalEntry;
module.exports.ALLOWED_MOODS = ALLOWED_MOODS;
