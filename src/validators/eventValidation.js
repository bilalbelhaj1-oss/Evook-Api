const joi = require('joi');

const eventInfoSchema = joi.object({
  title: joi.string().min(3).max(50).required(),
  description: joi.string().min(50).max(1000).required(),
  allowedAge: joi.string().valid('all', '+9','+13', '+15', '+18', '+21').required(),
  category: joi.string().min(3).max(50).required(),
  keywords: joi.array().items(joi.string().min(3).max(50)),
  maxCapacity: joi.number().integer().min(10).required()
});

const eventDateLocationSchema = joi.object({
  date: joi.date().min('now').required(),

  startTime: joi.string()
    .pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .required()
    .messages({
      'string.pattern.base': 'Start time must be in HH:mm format',
    }),

  endTime: joi.string()
    .pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .required()
    .custom((value, helpers) => {
      const { startTime } = helpers.state.ancestors[0];
      if (!startTime) return value;

      const [startH, startM] = startTime.split(':').map(Number);
      const [endH, endM] = value.split(':').map(Number);

      if (endH > startH || (endH === startH && endM > startM)) return value;
      return helpers.message('End time must be after start time');
    }),

  timeZone: joi.string().min(3).required(),

  venueName: joi.string().min(3).max(50).required(),
  country: joi.string().min(3).max(50).required(),
  city: joi.string().min(3).max(50).required(),
  address: joi.string().min(6).max(100).required(),

  lat: joi.number(),
  lng: joi.number(),
});



const ticketSchema = joi.object({
  name: joi.string().min(2).max(30).required(),
  price: joi.number().min(0).required(),
  stock: joi.number().integer().min(1).required(),
  saleStart: joi.date().min('now').max(joi.ref('$eventStartDate')).required(),
  saleEnd: joi.date().greater(joi.ref('saleStart')).max(joi.ref('$eventStartDate')).required(),
  perks: joi.array().items(joi.string().min(3).max(100)).optional(),
  theme: joi.object({
    bg: joi.string(),
    color: joi.string()
  })
});


const eventTicketsSchema = joi.object({
  tickets: joi.array().items(ticketSchema).min(1).required()
});

const draftEventInfoSchema = joi.object({
  title: joi.string().min(3).max(50),
  description: joi.string().min(50).max(1000),
  allowedAge: joi.string().valid('all', '+9','+13', '+15', '+18', '+21'),
  targetAudience: joi.array().items(joi.string().min(3).max(50)).min(1),
  categories: joi.array().items(joi.string().min(3).max(50)).min(1),
  keywords: joi.array().items(joi.string().min(3).max(50)),
  maxCapacity: joi.number().integer().min(10)
});

const draftEventDateLocationSchema = eventDateLocationSchema.fork(Object.keys(eventDateLocationSchema.describe().keys), schema => schema.optional());

const draftEventTicketsSchema = eventTicketsSchema.fork(Object.keys(eventTicketsSchema.describe().keys), schema => schema.optional());


module.exports = {
  eventInfoSchema,
  eventDateLocationSchema,
  ticketSchema,
  eventTicketsSchema,
  draftEventInfoSchema,
  draftEventDateLocationSchema,
  draftEventTicketsSchema
};
