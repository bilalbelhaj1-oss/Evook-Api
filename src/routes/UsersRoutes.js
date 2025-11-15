const express = require('express');
const passport  = require('passport');
const {userRegisterSchema, userLoginSchema, userUpdateSchema, changePasswordSchema,
    ResetPasswordSchema,
} = require('../validators/userValidation');
const { validate } = require('../middleware/validate');
const upload = require('../middleware/upload');
const userController = require('../controllers/userControllers');
const { authenticate, authorization } = require('../middleware/auth');
const router = express.Router();
// done
router.post('/auth/register',upload.single('avatar') , validate(userRegisterSchema),userController.registerUser);
// done
router.get('/auth/verify-email/:userId/:token', userController.verifyEmail);
// done
router.post('/auth/login', validate(userLoginSchema), userController.loginUser);
// done
router.get('/me', authenticate , userController.userInfo);
// done
router.put('/me', authenticate , upload.single('avatar'), validate(userUpdateSchema), userController.updateUserInfo);

router.put('/auth/change-password', authenticate ,validate(changePasswordSchema), userController.changePassword);
// done
router.post('/auth/forgot-password', userController.forgotPassword);
// done
router.post('/auth/verify-code', userController.verifyCode);
// done
router.post('/auth/reset-password', validate(ResetPasswordSchema), userController.ressetPassword);

router.delete('/me', authenticate , userController.deleteUser);

// done
router.post('/me/logout', authenticate , userController.logoutUser);

router.get('/auth/access-token', userController.getNewAccessToken);
router.get('/allUsers', authenticate, authorization('admin') ,userController.getAllUsers);
router.get('/me/interestedEvents', authenticate , userController.getUserInterestedEvents);

router.get('/me/myEvents', authenticate , userController.getUserEvents);

router.get('/me/bookedEvents', authenticate , userController.getUserBookings);
// done
router.get('/auth/google', passport.authenticate('google', {scope:['profile', 'email']}));
// done
router.get('/auth/google/callback', passport.authenticate('google', {session:false, failureRedirect:`${process.env.CLIENT_URL}/login`}), userController.googleAuthenticate);

// done
router.get('/stripe/connect',authenticate ,userController.connectStripeAccount);

// done
router.post('/stripe/complete', authenticate, userController.connectStripeComplete);

// done
router.get('/request-to-organize-event', userController.requestToOrganizeEvent);

router.get('/dashboard/overview', authenticate, userController.getDashboardStats);

module.exports = router;