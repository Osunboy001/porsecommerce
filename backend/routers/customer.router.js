import { Router } from 'express'
import { requireCustomerAuth } from '../middlewares/customer-auth.middleware.js'
import { requireTurnstile } from '../middlewares/turnstile.middleware.js'
import {
  addWishlist,
  forgotPassword,
  login,
  me,
  notifications,
  orders,
  overview,
  readNotification,
  register,
  removeWishlist,
  resendVerification,
  resendVerificationCode,
  resetPassword,
  updateMe,
  verifyEmail,
  verifyEmailCode,
  wishlist,
} from '../controllers/customer-auth.controller.js'
import * as reviews from '../controllers/customer-review.controller.js'
import { uploadImage } from '../controllers/upload.controller.js'

const router = Router()

router.post('/register', requireTurnstile, register)
router.post('/login', requireTurnstile, login)
router.get('/verify-email', verifyEmail)
router.post('/verify-email/resend', requireCustomerAuth, resendVerification)
router.post('/verify-code', verifyEmailCode)
router.post('/verify-code/resend', resendVerificationCode)
router.post('/forgot-password', forgotPassword)
router.post('/reset-password', resetPassword)
router.get('/me', requireCustomerAuth, me)
router.patch('/me', requireCustomerAuth, updateMe)
router.get('/overview', requireCustomerAuth, overview)
router.get('/orders', requireCustomerAuth, orders)
router.get('/wishlist', requireCustomerAuth, wishlist)
router.post('/wishlist', requireCustomerAuth, addWishlist)
router.delete('/wishlist/:productId', requireCustomerAuth, removeWishlist)
router.get('/notifications', requireCustomerAuth, notifications)
router.patch('/notifications/:id/read', requireCustomerAuth, readNotification)

router.get('/reviews/eligible', requireCustomerAuth, reviews.eligible)
router.get('/reviews', requireCustomerAuth, reviews.list)
router.post('/reviews', requireCustomerAuth, reviews.create)
router.patch('/reviews/:id', requireCustomerAuth, reviews.update)
router.post('/uploads', requireCustomerAuth, uploadImage)

export default router
