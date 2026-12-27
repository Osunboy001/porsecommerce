import { Router } from 'express'
import { chat, status } from '../controllers/support.controller.js'
import { requireTurnstile } from '../middlewares/turnstile.middleware.js'

const router = Router()

router.get('/status', status)
router.post('/chat', requireTurnstile, chat)

export default router
