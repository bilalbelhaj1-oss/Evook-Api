const express = require('express');
const eventController = require('../controllers/EventControllers');
const upload = require('../middleware/upload');
const {
    eventInfoSchema,
    eventDateLocationSchema,
    eventTicketsSchema,
} = require('../validators/eventValidation')
const {validate, validateTickets,draftValidate,
    validateFullEvent,addTicketValidate } = require('../middleware/validate');
const { authenticate, authorization } =  require('../middleware/auth');
const router = express.Router();
// getAllEvents
router.get('/events', eventController.getAllEvents);

// getEvent
router.get('/event/:eventId', eventController.getEventDetails);

// CREATE EVENT:
// save step1: Basic Info
router.post('/event',authenticate,validate(eventInfoSchema) ,eventController.createEvent);
// save step2 : Location && dates
router.put('/event/:eventId/DatesLocation',authenticate,validate(eventDateLocationSchema) ,eventController.eventDateTimeLocation);
// save step3 : Tickets
router.put('/event/:eventId/tickets',authenticate,validateTickets(eventTicketsSchema) ,eventController.eventTickets);
// save step4 : Media
router.put('/event/:eventId/media',authenticate,upload.fields([{name:'banner', maxCount:1},{name:'gallery',maxCount:6}]), eventController.eventMedia);

// publish event
router.put('/event/:eventId/publish',authenticate, validateFullEvent, eventController.publishEvent);

// Create new draft 
router.put('/event/draft', authenticate, draftValidate, eventController.draftEvent);

// Update existing draft
router.put('/event/draft/:eventId', authenticate, draftValidate, eventController.draftEvent);

// edit event
router.put('/event/:eventId',authenticate, validate(eventInfoSchema), eventController.editEvent);

// delete event
router.delete('/event/:eventId',authenticate, eventController.deleteEvent);

// cancel event
router.patch('/event/cancel/:eventId',authenticate, eventController.cancelEvent);

// mark as interested
router.post('/event/:eventId/interest',authenticate, eventController.markInterested);

// remove from interested
router.put('/event/:eventId/uninterest',authenticate, eventController.unmarkInterested);

// list interested users
router.get('/event/:eventId/interestedUsers', eventController.listInterestedUsers);

// tickets CRUD

// add ticket
router.post('/event/:eventId/ticket', authenticate, addTicketValidate, eventController.addTicket);

// get ticket
router.get('/event/:eventId/ticket/:ticketId',authenticate ,eventController.getTicket);
// update ticket
router.put('/event/:eventId/ticket/:ticketId',authenticate ,eventController.updateTicket);
// delete ticket
router.delete('/event/:eventId/ticket/:ticketId',authenticate ,eventController.deleteTicket);

// media

// update banner 
router.put('/event/:eventId/updateBanner',authenticate ,upload.single('banner'),eventController.updateBanner);

// add file to gallery
router.put('/event/:eventId/addFile',authenticate ,upload.single('file'),eventController.addMediaTogallery);

// delete media From Gallery
router.put('/event/:eventId/deleteMedia',authenticate ,eventController.deleteGalleryMedia);

router.get('/event/:eventId/stat', authenticate, eventController.getEventStat);

router.get('/event/:id/downloadAttendees', authenticate, eventController.downloaAttendeesList);

module.exports = router;