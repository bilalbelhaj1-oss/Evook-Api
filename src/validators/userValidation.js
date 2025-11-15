const joi = require('joi');
const userRegisterSchema = joi.object({
    firstName: joi.string().label('First Name').min(3).max(30).required(),
    lastName: joi.string().label('Last Name').min(3).max(30).required(),
    email: joi.string().email().required().max(50),
    password: joi.string().min(8).max(50).required(),
    confirmPassword: joi.string().label('password Confirmation').equal(joi.ref('password')).required()
})

const userLoginSchema = joi.object({
    email: joi.string().required().max(50),
    password: joi.string().min(8).max(50).required(),
})

const userUpdateSchema = userRegisterSchema.fork(Object.keys(userRegisterSchema.describe().keys), schema => schema.optional());

const changePasswordSchema = joi.object({
    currentPassword: joi.string().label('Current Password').min(8).max(50).required(),
    newPassword: joi.string().label('New Password').min(8).max(50).required(),
    confirmNewPassword: joi.string().label('confirm New Password').equal(joi.ref('newPassword')).required()
})

const ResetPasswordSchema = joi.object({
    email: joi.string().required().max(50),
    newPassword: joi.string().label('New Password').min(8).max(50).required(),
    confirmNewPassword: joi.string().label('confirm New Password').equal(joi.ref('newPassword')).required()
})

module.exports = {
    userRegisterSchema,
    userLoginSchema,
    userUpdateSchema,
    changePasswordSchema,
    ResetPasswordSchema,
}