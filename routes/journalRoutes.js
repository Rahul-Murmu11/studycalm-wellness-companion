const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  createEntry,
  getEntries,
  deleteEntry,
} = require('../controllers/journalController');

const router = express.Router();

// All journal routes require a valid JWT
router.use(authMiddleware);

router.post('/', createEntry);
router.get('/', getEntries);
router.delete('/:id', deleteEntry);

module.exports = router;
