const { z } = require('zod');

const uuidParamSchema = z.object({
  id: z.uuid()
});

const runIdParamSchema = z.object({
  runId: z.uuid()
});

const documentIdParamSchema = z.object({
  id: z.uuid()
});

const legacyDataIdParamSchema = z.object({
  id: z.coerce.number().int().positive()
});

const questionSchema = z.string().trim().min(3).max(5000);

const retrievalConfigShape = {
  chunkSize: z.coerce.number().int().min(300).max(4000).optional(),
  overlap: z.coerce.number().int().min(0).max(12).optional(),
  topK: z.coerce.number().int().min(1).max(8).optional(),
  keywordBoost: z.coerce.number().min(0).max(2).optional(),
  confidenceThreshold: z.coerce.number().min(0).max(1).optional(),
  preferOllama: z.coerce.boolean().optional()
};

const optionalDocumentIdSchema = z.object({
  documentId: z.uuid().nullable().optional()
});

const optionalDocumentIdsShape = {
  documentId: z.uuid().nullable().optional(),
  documentIds: z.array(z.uuid()).min(1).max(8).optional()
};

const askQuestionBodySchema = z.object({
  question: questionSchema,
  ...optionalDocumentIdsShape,
  ...retrievalConfigShape
}).refine((value) => !value.documentIds || !value.documentId || value.documentIds.includes(value.documentId), {
  message: 'documentId must be included in documentIds when both are provided',
  path: ['documentIds']
});

const indexDocumentBodySchema = z.object({
  chunkSize: z.coerce.number().int().min(300).max(4000).optional(),
  overlap: z.coerce.number().int().min(0).max(12).optional()
});

const experimentVariantSchema = z.object({
  label: z.string().trim().min(1).max(120).optional(),
  ...retrievalConfigShape
});

const legacyDataCreateBodySchema = z.object({
  name: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(2000)
});

const legacyDataUpdateBodySchema = z.object({
  name: z.string().trim().min(3).max(120).optional(),
  description: z.string().trim().min(10).max(2000).optional()
}).refine((value) => value.name !== undefined || value.description !== undefined, {
  message: 'At least one field is required for update'
});

const experimentsRunBodySchema = z.object({
  question: questionSchema,
  ...optionalDocumentIdsShape,
  baseline: experimentVariantSchema.optional().nullable(),
  variants: z.array(experimentVariantSchema).max(2).optional().default([])
}).refine((value) => !value.documentIds || !value.documentId || value.documentIds.includes(value.documentId), {
  message: 'documentId must be included in documentIds when both are provided',
  path: ['documentIds']
});

const agentAskBodySchema = z.object({
  question: questionSchema,
  ...optionalDocumentIdsShape,
  config: z.object({
    ...retrievalConfigShape,
    maxToolCalls: z.coerce.number().int().min(1).max(4).optional()
  }).optional().default({})
}).refine((value) => !value.documentIds || !value.documentId || value.documentIds.includes(value.documentId), {
  message: 'documentId must be included in documentIds when both are provided',
  path: ['documentIds']
});

module.exports = {
  uuidParamSchema,
  runIdParamSchema,
  documentIdParamSchema,
  legacyDataIdParamSchema,
  optionalDocumentIdSchema,
  legacyDataCreateBodySchema,
  legacyDataUpdateBodySchema,
  askQuestionBodySchema,
  indexDocumentBodySchema,
  experimentsRunBodySchema,
  agentAskBodySchema
};