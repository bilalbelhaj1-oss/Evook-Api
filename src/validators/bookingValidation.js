const joi = require('joi');

const userInfoSchema = joi.object({
    firstName: joi.string().min(3).max(30).required(),
    lastName: joi.string().min(3).max(30).required(),
    email: joi.string().email().required(),
    phone: joi.string().optional(),
})

module.exports = {userInfoSchema};
