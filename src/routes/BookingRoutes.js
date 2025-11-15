const express = require('express');
const bookingController =  require('../controllers/BookingController');
const { authenticate, authorization } = require('../middleware/auth');
const  { validate } = require('../middleware/validate');
const  {userInfoSchema} = require('../validators/bookingValidation');
const router = express.Router();

router.post('/create/:eventId/:ticketId',authenticate,validate(userInfoSchema) ,bookingController.bookTicket);
router.put('/confirm/:ticketId',authenticate , bookingController.confirmBooking);

router.put('/cancel/:ticketId', authenticate, bookingController.cancelBooking);
// view booked ticket 
router.get('/ticket/:ticketId', authenticate, bookingController.getTicket);

router.delete('/ticket/:ticketId', authenticate, bookingController.deleteTicket);
router.get('/payments/download-pdf', authenticate, bookingController.downloadPaymentsList);
router.get('/payments', authenticate, bookingController.getPaymentsHistory);
router.get('/payments/:id', bookingController.getPaymentDetails);

router.post('/test', bookingController.testWebHook);
router.get('/ticket/download/:id', authenticate, bookingController.downloadTicket)

router.get('/payments/download-pdf', authenticate, bookingController.downloadPaymentsList);
module.exports = router;