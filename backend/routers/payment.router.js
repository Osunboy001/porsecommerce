import { Router } from 'express'
import { flutterwaveWebhook, startPayment, verifyPayment } from '../controllers/payment.controller.js'

const router = Router()

router.post('/initialize', startPayment)
router.get('/verify/:txRef', verifyPayment)
router.post('/webhook', flutterwaveWebhook)

export default router
