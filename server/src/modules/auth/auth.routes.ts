import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { loginSchema, registerSchema } from '../../validators/auth.validators.js';
import { loginHandler, meHandler, registerHandler } from './auth.controller.js';

export const authRouter = Router();

authRouter.post('/register', validateRequest(registerSchema), registerHandler);
authRouter.post('/login', validateRequest(loginSchema), loginHandler);
authRouter.get('/me', requireAuth, meHandler);
