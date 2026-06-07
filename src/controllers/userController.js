'use strict';

const db = require('../config/database');
const { topMatches } = require('../services/matchingService');

const VALID_EDUCATION_LEVELS = [
  'high_school',
  'associate',
  'bachelor',
  'master',
  'doctorate',
  'other',
];

// POST /users
async function createUser(req, reply) {
  const { name, age, city, educationLevel, goals, score_selfGrowth } = req.body;

  if (!VALID_EDUCATION_LEVELS.includes(educationLevel)) {
    return reply.status(400).send({
      error: 'Invalid educationLevel',
      validValues: VALID_EDUCATION_LEVELS,
    });
  }

  const { rows } = await db.query(
    `INSERT INTO users (name, age, city, education_level, goals, score_self_growth)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, name, age, city, education_level AS "educationLevel",
               goals, score_self_growth AS "score_selfGrowth", created_at AS "createdAt"`,
    [name, age, city, educationLevel, goals, score_selfGrowth],
  );

  return reply.status(201).send(rows[0]);
}

// GET /users
async function listUsers(req, reply) {
  const { rows } = await db.query(
    `SELECT id, name, age, city,
            education_level      AS "educationLevel",
            goals,
            score_self_growth    AS "score_selfGrowth",
            created_at           AS "createdAt"
     FROM users
     ORDER BY created_at DESC`,
  );
  return reply.send(rows);
}

// GET /users/:id/match
async function matchUser(req, reply) {
  const { id } = req.params;

  const { rows: targetRows } = await db.query(
    `SELECT id, name, age, city,
            education_level   AS "educationLevel",
            goals,
            score_self_growth AS "score_selfGrowth"
     FROM users WHERE id = $1`,
    [id],
  );

  if (targetRows.length === 0) {
    return reply.status(404).send({ error: 'User not found' });
  }

  const target = targetRows[0];

  // Fetch all other users. At scale this would be replaced by a pre-filtered
  // query (see README performance notes), but correctness is kept simple here.
  const { rows: candidates } = await db.query(
    `SELECT id, name, age, city,
            education_level   AS "educationLevel",
            goals,
            score_self_growth AS "score_selfGrowth"
     FROM users WHERE id != $1`,
    [id],
  );

  const matches = topMatches(target, candidates, 3);

  return reply.send({
    userId: id,
    matches: matches.map(({ user, score, breakdown }) => ({
      user,
      compatibilityScore: score,
      breakdown,
    })),
  });
}

module.exports = { createUser, listUsers, matchUser };
