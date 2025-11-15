const AppError = require('../utils/AppError');
const Event = require('../models/Event');
const allowedDrafts = ['title', 'description', 'venueName', 'country', 'city', 'address', 'coordinates', 'category', 'keywords', 'allowedAge', 'targetAudience', 'speakersArtists', 'tickets', 'maxCapacity', 'date', 'endTime','startTime' ,'timeZone','draftStep'];
const {draftEventInfoSchema,draftEventDateLocationSchema, eventTicketsSchema, draftEventTicketsSchema, eventInfoSchema,ticketSchema,eventDateLocationSchema} = require('../validators/eventValidation');

const validate = (schema) => {
    return (req, _, next) => {
        const { error, value } = schema.validate(req.body);
        if(error) return next(new AppError(error.details[0].message, 400));
        req.body =  value;
        next();
    }
}
const validateTickets = (schema) => {
    return async (req, _, next) => {
        try{
            const userId = req.user.userId;
        const eventId = req.params.eventId;
        if(!eventId) return next(new AppError('no eventid', 400));
        if (!req.body.tickets || !Array.isArray(req.body.tickets) || req.body.tickets.length === 0) {
            return next(new AppError('Please provide at least one ticket type', 400))
          }
        const event = await Event.findOne({ _id: eventId, userId });
        if(!event) return next(new AppError('Event Not Found', 400));

        const { error, value } = schema.validate({ tickets:req.body.tickets }, {
            context: { eventStartDate: event.date },
            allowUnknown:true 
        });
        if (error) return next(new AppError(error.details[0].message, 400));
        req.tickets = value.tickets;
        next();
        }catch(err){
            next(err);
        }
    }
}
const draftValidate = async (req, _, next) =>{
    const eventId = req.params.eventId || null;
    const step = req.body.draftStep || 1;
    const drafts = Object.keys(req.body);
    const isValidOperation = drafts.every((field) => allowedDrafts.includes(field));
    if (!isValidOperation) return next(new AppError('Invalid draft fields', 400));
    if (!step) return next(new AppError('no draft step', 400));
    if (!eventId && step > 1) return next(new AppError('no eventid', 400));
    let error;
    let value;
    switch(step){
        case 1:
            const res = draftEventInfoSchema.validate(req.body, {allowUnknown:true});
            error = res.error;
            value = res.value;
            break;
        case 2:
            const res2 = draftEventDateLocationSchema.validate(req.body, {allowUnknown:true});
            error = res2.error;
            value = res2.value;
            break;
        case 3:
            if(!eventId) return next(new AppError('no eventid', 400));
            const event = await Event.findOne({_id: eventId,userId: req.user.userId});
            if(!event) return next(new AppError('Event Not Found', 400));
            const res3 = draftEventTicketsSchema.validate({tickets: req.body.tickets}, {context: { eventStartDate: event.startDate }});
            error = res3.error;
            value = res3.value;
            break;
    }
    if (error) return next(new AppError(error.details[0].message, 400));
    if(step === 3) req.body = {tickets: value.tickets};
    else req.body =  value;
    next();
}
const validateFullEvent = async (req, _, next) => {
    const userId = req.user.userId;
    const eventId = req.params.eventId;

    try{
        const event = await Event.findOne({ _id: eventId, userId });
        if(!event) throw new AppError('Event Not Found', 404);
            const { error:infoError } = eventInfoSchema.validate({
              title:event.title,
              description:event.description,
              allowedAge:event.allowedAge,
              category:event.category,
              keywords:event.keywords,
              maxCapacity:event.maxCapacity
            });
            if(infoError) throw new AppError(`Could not Publish your event:${infoError.details[0].message}`);
            const {error:dateLocationError} = eventDateLocationSchema.validate({
            date: event.date,
            endTime: event.endTime,
            startTime: event.startTime,
            timeZone: event.timeZone,
            venueName: event.venueName,
            country: event.country,
            city: event.city,
            address: event.address,
            lat: event.coordinates?.lat,
            lng: event.coordinates?.lng
            });
            if (!event.banner) throw new AppError('Banner is required to publish', 400);
    if (!event.tickets || event.tickets.length === 0) throw new AppError('At least one ticket is required', 400);

    const ticketsPlain = event.tickets.map(t => t.toObject());
const { error: ticketsError } = eventTicketsSchema.validate(
  { tickets: ticketsPlain },
  { context: { eventStartDate: event.date }, allowUnknown: true }
);
        if(ticketsError) throw new AppError(`Could not Publish your event:${ticketsError.details[0].message}`,400);
        if (new Date(event.endDate) < new Date()) 
              throw new AppError('Cannot publish an event that already ended', 400);
        if(dateLocationError) throw new AppError(`Could not Publish your event:${dateLocationError.details[0].message}`,400);
        req.event = event;
        next();
    }catch(err){
        next(err);
    }
}
const addTicketValidate = async (req, _, next) => {
    const eventId = req.params.eventId;
    const userId = req.user.userId;
    try {
        const event = await Event.findOne({_id: eventId, userId});
        if(!event) return next(new AppError('Event Not Found', 404));

        const {error, value} = ticketSchema.validate(req.body, { context: { eventStartDate: event.date } });
        if(error) return next(new AppError(`Invalid ticket data: ${error.details[0].message}`, 400));

        req.body = value;
        req.event = event;
        next(); 
    } catch(err) {
        next(err);
    }
};
module.exports = {
    validate,
    validateTickets,
    draftValidate,
    validateFullEvent,
    addTicketValidate
}