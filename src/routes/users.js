'use strict';

const { createUser, listUsers, matchUser } = require('../controllers/userController');

const educationLevelEnum = [
  'high_school',
  'associate',
  'bachelor',
  'master',
  'doctorate',
  'other',
];

const userResponseSchema = {
  type: 'object',
  properties: {
    id:              { type: 'string', format: 'uuid' },
    name:            { type: 'string' },
    age:             { type: 'integer' },
    city:            { type: 'string' },
    educationLevel:  { type: 'string', enum: educationLevelEnum },
    goals:           { type: 'array', items: { type: 'string' } },
    score_selfGrowth:{ type: 'integer' },
    createdAt:       { type: 'string' },
  },
};

async function userRoutes(fastify) {
  fastify.post('/users', {
    schema: {
      body: {
        type: 'object',
        required: ['name', 'age', 'city', 'educationLevel', 'goals', 'score_selfGrowth'],
        properties: {
          name:             { type: 'string', minLength: 1, maxLength: 255 },
          age:              { type: 'integer', minimum: 18, maximum: 120 },
          city:             { type: 'string', minLength: 1, maxLength: 255 },
          educationLevel:   { type: 'string', enum: educationLevelEnum },
          goals:            { type: 'array', items: { type: 'string', minLength: 1 } },
          score_selfGrowth: { type: 'integer', minimum: 0, maximum: 100 },
        },
        additionalProperties: false,
      },
      response: {
        201: userResponseSchema,
      },
    },
  }, createUser);

  fastify.get('/users', {
    schema: {
      response: {
        200: { type: 'array', items: userResponseSchema },
      },
    },
  }, listUsers);

  fastify.get('/users/:id/match', {
    schema: {
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', format: 'uuid' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            userId: { type: 'string' },
            matches: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  user:               userResponseSchema,
                  compatibilityScore: { type: 'number' },
                  breakdown: {
                    type: 'object',
                    properties: {
                      city:       { type: 'number' },
                      age:        { type: 'number' },
                      goals:      { type: 'number' },
                      selfGrowth: { type: 'number' },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  }, matchUser);
}

module.exports = userRoutes;
