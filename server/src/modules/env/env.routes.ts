import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  auditQuerySchema,
  bulkImportSchema,
  createVarSchema,
  deleteVarSchema,
  driftQuerySchema,
  exportQuerySchema,
  listVarsSchema,
  updateVarSchema,
} from '../../validators/env.validators.js';
import {
  auditHandler,
  bulkImportHandler,
  createVarHandler,
  deleteVarHandler,
  driftHandler,
  exportHandler,
  listVarsHandler,
  updateVarHandler,
} from './env.controller.js';

export const envRouter = Router({ mergeParams: true });

envRouter.use(requireAuth);

envRouter.get('/vars', validateRequest(listVarsSchema), listVarsHandler);
envRouter.post('/vars', validateRequest(createVarSchema), createVarHandler);
envRouter.post('/vars/import', validateRequest(bulkImportSchema), bulkImportHandler);
envRouter.patch('/vars/:varId', validateRequest(updateVarSchema), updateVarHandler);
envRouter.delete('/vars/:varId', validateRequest(deleteVarSchema), deleteVarHandler);
envRouter.get('/drift', validateRequest(driftQuerySchema), driftHandler);
envRouter.get('/export', validateRequest(exportQuerySchema), exportHandler);
envRouter.get('/audit', validateRequest(auditQuerySchema), auditHandler);
