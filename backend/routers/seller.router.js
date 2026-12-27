import { Router } from 'express'
import {
  login,
  me,
  resendVerificationCode,
  signup,
  store,
  verifyEmailCode,
} from '../controllers/seller-auth.controller.js'
import * as products from '../controllers/seller-product.controller.js'
import { uploadImage } from '../controllers/upload.controller.js'
import { requireSellerAuth } from '../middlewares/seller-auth.middleware.js'
import { requireTurnstile } from '../middlewares/turnstile.middleware.js'

const router = Router()

router.post('/signup', requireTurnstile, signup)
router.post('/login', requireTurnstile, login)
router.post('/verify-code', verifyEmailCode)
router.post('/verify-code/resend', resendVerificationCode)
router.get('/me', requireSellerAuth, me)
router.post('/uploads', requireSellerAuth, uploadImage)

router.use('/products', requireSellerAuth)
router.get('/products', products.list)
router.get('/products/:id', products.getOne)
router.post('/products', products.create)
router.patch('/products/:id', products.update)
router.delete('/products/:id', products.remove)

router.get('/:slug', store)

export default router
