/**
 * middleware/validate.js
 * Wraps express-validator's validationResult.
 * Use after any array of check() validators in a route definition.
 *
 * Usage:
 *   router.post('/register', [...validators], validate, authController.register);
 */

'use strict';

const { validationResult } = require('express-validator');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      error:   'Validation failed',
      details: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  next();
}

module.exports = validate;
