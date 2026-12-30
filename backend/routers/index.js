import { Router } from 'express'
import healthRouter from './health.router.js'
import categoryRouter from './category.router.js'
import productRouter from './product.router.js'
import sellerRouter from './seller.router.js'
import adminRouter from './admin/index.js'
import customerRouter from './customer.router.js'
import supportRouter from './support.router.js'
import paymentRouter from './payment.router.js'

const router = Router()

router.use('/health', healthRouter)
router.use('/categories', categoryRouter)
router.use('/products', productRouter)
router.use('/sellers', sellerRouter)
router.use('/admin', adminRouter)
router.use('/customers', customerRouter)
router.use('/support', supportRouter)
router.use('/payments', paymentRouter)

export default router
