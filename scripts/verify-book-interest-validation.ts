import assert from 'node:assert/strict';
import {
  INTEREST_BOOK_TYPES,
  INTEREST_EXAMS,
  NINE_PLANNED_BOOKS,
  normalizeIndianMobile,
  VALID_BOOK_CHOICES,
} from '../src/lib/bookstore/interest-catalog';

// 1. Mobile normalization regression checks
assert.equal(normalizeIndianMobile('9876543210'), '9876543210');
assert.equal(normalizeIndianMobile('+91 98765-43210'), '9876543210');
assert.equal(normalizeIndianMobile('919876543210'), '9876543210');
assert.equal(normalizeIndianMobile('09876543210'), '9876543210');
assert.equal(normalizeIndianMobile('12345'), '12345');

// 2. 9 planned books x 3 language editions = 27 editions + NOT_INTERESTED
assert.equal(INTEREST_EXAMS.length, 3);
assert.equal(INTEREST_BOOK_TYPES.length, 3);
assert.equal(NINE_PLANNED_BOOKS.length, 9);
assert.equal(VALID_BOOK_CHOICES.size, 4);
assert.ok(VALID_BOOK_CHOICES.has('English'));
assert.ok(VALID_BOOK_CHOICES.has('Tamil'));
assert.ok(VALID_BOOK_CHOICES.has('Hindi'));
assert.ok(VALID_BOOK_CHOICES.has('NOT_INTERESTED'));

console.log('verify-book-interest-validation: ALL PASS (4/4)');
