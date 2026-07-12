const express = require('express');
const { AppError } = require('../lib/errors');
const { asyncHandler } = require('../lib/http');
const { validateRequest } = require('../lib/validate-request');
const {
  legacyDataIdParamSchema,
  legacyDataCreateBodySchema,
  legacyDataUpdateBodySchema
} = require('../lib/schemas');

function createLegacyDataRouter() {
  const router = express.Router();

  const dataStore = [
    {
      id: 1,
      name: 'Sample Item 1',
      description: 'Legacy CRUD remains available while the AI workflow ships.',
      createdAt: new Date().toISOString()
    },
    {
      id: 2,
      name: 'Sample Item 2',
      description: 'Use this route to verify existing starter APIs still work.',
      createdAt: new Date().toISOString()
    }
  ];
  let nextId = 3;

  router.get('/', (req, res) => {
    res.json(dataStore);
  });

  router.get('/:id', validateRequest({ params: legacyDataIdParamSchema }), asyncHandler(async (req, res) => {
    const item = dataStore.find((entry) => entry.id === req.params.id);
    if (!item) {
      throw AppError.notFound('Item not found');
    }
    res.json(item);
  }));

  router.post('/', validateRequest({ body: legacyDataCreateBodySchema }), asyncHandler(async (req, res) => {
    const item = {
      id: nextId++,
      name: req.body.name,
      description: req.body.description,
      createdAt: new Date().toISOString()
    };
    dataStore.push(item);
    res.status(201).json(item);
  }));

  router.put('/:id', validateRequest({ params: legacyDataIdParamSchema, body: legacyDataUpdateBodySchema }), asyncHandler(async (req, res) => {
    const item = dataStore.find((entry) => entry.id === req.params.id);
    if (!item) {
      throw AppError.notFound('Item not found');
    }

    if (req.body.name !== undefined) {
      item.name = req.body.name;
    }

    if (req.body.description !== undefined) {
      item.description = req.body.description;
    }

    res.json(item);
  }));

  router.delete('/:id', validateRequest({ params: legacyDataIdParamSchema }), asyncHandler(async (req, res) => {
    const index = dataStore.findIndex((entry) => entry.id === req.params.id);
    if (index === -1) {
      throw AppError.notFound('Item not found');
    }
    dataStore.splice(index, 1);
    res.status(204).send();
  }));

  return router;
}

module.exports = { createLegacyDataRouter };